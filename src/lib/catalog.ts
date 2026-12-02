import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { INDIA_CATALOG } from "@/data/india-catalog";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Vehicle catalog = curated Indian-market list (also seeded into Supabase)
 * + NHTSA vPIC (U.S. government open data, free, no key) for international makes/models.
 * vPIC responses are public, non-user data, cached for a day in the Next.js Data Cache
 * (fetch `next.revalidate`), so nothing user-specific is ever cached.
 */

export type CatalogMakeOption = { name: string; source: "curated_india" | "nhtsa_vpic"; country?: string };
export type CatalogModelOption = { name: string; source: "curated_india" | "nhtsa_vpic"; discontinued?: boolean };

const VPIC = "https://vpic.nhtsa.dot.gov/api/vehicles";
const VPIC_REVALIDATE_SECONDS = 60 * 60 * 24; // one day

/** vPIC returns UPPERCASE names; make them readable ("MERCEDES-BENZ" → "Mercedes-Benz", keep "BMW"). */
export function prettifyName(raw: string) {
  const name = raw.trim();
  if (name !== name.toUpperCase()) return name;
  return name
    .split(/(\s|-)/)
    .map((w) => (w.length <= 3 && /^[A-Z0-9]+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join("");
}

async function fetchVpicMakes(): Promise<string[]> {
  try {
    const types = ["car", "multipurpose passenger vehicle (mpv)"];
    const results = await Promise.all(
      types.map(async (t) => {
        const res = await fetch(`${VPIC}/GetMakesForVehicleType/${encodeURIComponent(t)}?format=json`, {
          signal: AbortSignal.timeout(15_000),
          next: { revalidate: VPIC_REVALIDATE_SECONDS },
        });
        if (!res.ok) return [] as string[];
        const json = (await res.json()) as { Results?: { MakeName?: string }[] };
        return (json.Results ?? []).map((r) => r.MakeName ?? "").filter(Boolean);
      })
    );
    return [...new Set(results.flat().map(prettifyName))];
  } catch {
    return [];
  }
}

async function fetchVpicModels(make: string): Promise<string[]> {
  try {
    const res = await fetch(`${VPIC}/GetModelsForMake/${encodeURIComponent(make)}?format=json`, {
      signal: AbortSignal.timeout(15_000),
      next: { revalidate: VPIC_REVALIDATE_SECONDS },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { Results?: { Model_Name?: string }[] };
    return [...new Set((json.Results ?? []).map((r) => (r.Model_Name ?? "").trim()).filter(Boolean))];
  } catch {
    return [];
  }
}

type DbMake = { id: number; name: string; country: string | null; source: string };
type DbModel = { name: string; source: string; discontinued: boolean };

/** Makes from the database (seeded curated list + cached vPIC), merged with live vPIC. */
export async function getMakes(supabase: SupabaseClient): Promise<CatalogMakeOption[]> {
  const { data } = await supabase.from("vehicle_makes").select("id, name, country, source").limit(5000);
  const dbMakes = (data ?? []) as DbMake[];
  const curated: CatalogMakeOption[] = dbMakes.length
    ? dbMakes.map((m) => ({
        name: m.name,
        source: m.source === "nhtsa_vpic" ? "nhtsa_vpic" : "curated_india",
        country: m.country ?? undefined,
      }))
    : INDIA_CATALOG.map((c) => ({ name: c.make, source: "curated_india", country: c.country }));
  const known = new Set(curated.map((c) => c.name.toLowerCase()));
  const vpic = (await fetchVpicMakes())
    .filter((n) => !known.has(n.toLowerCase()) && !known.has(n.toLowerCase().replace(/\s/g, "-")))
    .map((name) => ({ name, source: "nhtsa_vpic" as const }));
  return [...curated, ...vpic].sort((a, b) => a.name.localeCompare(b.name));
}

/** Models for one make: database first, then vPIC (and cache new vPIC models in the DB when possible). */
export async function getModels(supabase: SupabaseClient, make: string): Promise<CatalogModelOption[]> {
  const { data: mk } = await supabase.from("vehicle_makes").select("id").ilike("name", make).maybeSingle();
  let out: CatalogModelOption[] = [];
  if (mk) {
    const { data } = await supabase
      .from("vehicle_models")
      .select("name, source, discontinued")
      .eq("make_id", mk.id)
      .limit(2000);
    out = ((data ?? []) as DbModel[]).map((m) => ({
      name: m.name,
      source: m.source === "nhtsa_vpic" ? "nhtsa_vpic" : "curated_india",
      discontinued: m.discontinued,
    }));
  }
  if (out.length === 0) {
    const curated = INDIA_CATALOG.find((c) => c.make.toLowerCase() === make.toLowerCase());
    out = (curated?.models ?? []).map((m) => ({ name: m.name, source: "curated_india", discontinued: !!m.d }));
  }
  const known = new Set(out.map((m) => m.name.toLowerCase()));
  // Maruti Suzuki → vPIC knows "Suzuki"; India-only brands (Tata, Mahindra…) are not in vPIC.
  const vpicName = make.toLowerCase() === "maruti suzuki" ? "Suzuki" : make;
  const fresh: string[] = [];
  for (const name of await fetchVpicModels(vpicName)) {
    if (!known.has(name.toLowerCase())) {
      out.push({ name, source: "nhtsa_vpic" });
      known.add(name.toLowerCase());
      fresh.push(name);
    }
  }
  if (fresh.length) void cacheVpicModels(make, fresh);
  return out.sort((a, b) => Number(!!a.discontinued) - Number(!!b.discontinued) || a.name.localeCompare(b.name));
}

/** Store vPIC results in the database (needs SUPABASE_SECRET_KEY; silently skipped otherwise). */
async function cacheVpicModels(make: string, models: string[]) {
  const admin = createAdminClient();
  if (!admin) return;
  try {
    const { data: existing } = await admin.from("vehicle_makes").select("id").ilike("name", make).maybeSingle();
    let makeId = existing?.id as number | undefined;
    if (!makeId) {
      const { data: inserted } = await admin
        .from("vehicle_makes")
        .insert({ name: make, source: "nhtsa_vpic" })
        .select("id")
        .single();
      makeId = inserted?.id;
    }
    if (!makeId) return;
    // `models` were already filtered against the DB list, so a plain insert is enough.
    await admin
      .from("vehicle_models")
      .insert(models.slice(0, 500).map((name) => ({ make_id: makeId, name, source: "nhtsa_vpic" })));
  } catch {
    // caching is best-effort
  }
}
