import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Vehicle } from "@/lib/types";

/** Read helpers. Every query runs as the signed-in user, so RLS limits results to their rows. */

export async function getVehicles(supabase: SupabaseClient) {
  const { data } = await supabase.from("vehicles").select("*").order("created_at", { ascending: true });
  return (data ?? []) as Vehicle[];
}

export async function getVehicle(supabase: SupabaseClient, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("vehicles").select("*").eq("id", id).maybeSingle();
  return (data as Vehicle | null) ?? null;
}

export async function getActiveVehicleId(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("profiles").select("active_vehicle_id").eq("id", userId).maybeSingle();
  return (data?.active_vehicle_id as string | null) ?? null;
}

/** Vehicles plus the id to pre-select (active vehicle, else first). */
export async function getVehiclesWithDefault(supabase: SupabaseClient, userId: string) {
  const [vehicles, activeId] = await Promise.all([getVehicles(supabase), getActiveVehicleId(supabase, userId)]);
  const defaultId = vehicles.find((v) => v.id === activeId)?.id ?? vehicles[0]?.id ?? null;
  return { vehicles, defaultId };
}

export function isUuid(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
