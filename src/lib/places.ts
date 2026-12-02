import "server-only";
import type { RepairCategory } from "@/lib/constants";

/**
 * Repair-place search.
 * Default: OpenStreetMap data via the free Overpass API (no ratings — OSM has none).
 * Optional: Google Places API (New) when PLACES_PROVIDER=google and GOOGLE_PLACES_API_KEY is set.
 * We NEVER fabricate places, ratings or phone numbers: every field comes from the provider.
 */

export type Capability = "listed" | "unverified";

export type Place = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distanceKm: number;
  address: string | null;
  phone: string | null;
  website: string | null;
  openingHours: string | null;
  kind: string; // e.g. "Car repair", "Tyre shop", "Car dealer"
  brand: string | null;
  listedServices: string[];
  capability: Capability; // does the provider explicitly list the requested specialty?
  rating: number | null;
  ratingCount: number | null;
  source: "openstreetmap" | "google";
  sourceUrl: string | null;
};

export type PlacesResult = {
  places: Place[];
  provider: "openstreetmap" | "google";
  attribution: string;
  note?: string;
};

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// ------------------------------------------------------------------ OSM
type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const yes = (v?: string) => v === "yes" || v === "only";

/** Which specialties does this OSM object explicitly list? */
function osmServices(tags: Record<string, string>): string[] {
  const s = new Set<string>();
  const shop = tags.shop;
  if (shop === "car_repair") s.add("general_mechanic");
  if (shop === "tyres" || yes(tags["service:vehicle:tyres"])) s.add("tyre_shop");
  if (shop === "batteries" || yes(tags["service:vehicle:batteries"])) s.add("battery_specialist");
  if (yes(tags["service:vehicle:air_conditioning"])) s.add("ac_repair");
  if (yes(tags["service:vehicle:electrical"]) || yes(tags["service:vehicle:car_electrical"]) || tags.car_repair?.includes("electrical"))
    s.add("auto_electrician");
  if (yes(tags["service:vehicle:body_repair"]) || yes(tags["service:vehicle:painting"]) || tags.car_repair?.match(/body|paint|dent/))
    s.add("body_shop");
  if (yes(tags["service:vehicle:glass"]) || yes(tags["service:vehicle:glass_repair"])) s.add("glass_repair");
  if (shop === "car" && (yes(tags["service:vehicle:repairs"]) || tags.service?.includes("repair") || tags.service?.includes("service")))
    s.add("authorized_service");
  if (yes(tags["service:vehicle:towing"]) || yes(tags["towing"])) s.add("towing");
  return [...s];
}

function osmKind(tags: Record<string, string>) {
  switch (tags.shop) {
    case "car_repair": return "Car repair";
    case "tyres": return "Tyre shop";
    case "car": return "Car dealer";
    case "car_parts": return "Car parts";
    case "batteries": return "Battery shop";
    default: return "Automotive";
  }
}

function osmAddress(t: Record<string, string>) {
  if (t["addr:full"]) return t["addr:full"];
  const parts = [
    [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "),
    t["addr:suburb"],
    t["addr:city"],
    t["addr:postcode"],
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

/**
 * Public Overpass servers are shared and are often at capacity, so we try
 * a configured endpoint first, then public instances, and report "busy" if all fail.
 */
async function overpassQuery(query: string, signal: AbortSignal): Promise<{ elements?: OsmElement[] }> {
  const endpoints = [
    process.env.OVERPASS_API_URL,
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
  ].filter((e): e is string => !!e);
  let busy = false;
  for (const endpoint of new Set(endpoints)) {
    signal.throwIfAborted();
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "MotiveAI/0.1 (educational project)",
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
      });
      if ([429, 502, 503, 504].includes(res.status)) {
        busy = true;
        continue;
      }
      if (!res.ok) continue;
      const text = await res.text();
      if (!text.trimStart().startsWith("{")) {
        busy = true; // capacity/error pages are returned as text/HTML
        continue;
      }
      const data = JSON.parse(text) as { elements?: OsmElement[]; remark?: string };
      if (data.remark || !Array.isArray(data.elements)) {
        busy = true;
        continue;
      }
      return data;
    } catch {
      signal.throwIfAborted();
      busy = true; // timeout or network error → try the next server
    }
  }
  throw new Error(busy ? "osm_busy" : "osm_failed");
}

async function searchOsm(lat: number, lng: number, radiusM: number, category: RepairCategory | "all", make: string | undefined, signal: AbortSignal): Promise<PlacesResult> {
  const query = `[out:json][timeout:15];
(
  nwr["shop"~"^(car_repair|tyres|car|batteries|car_parts)$"](around:${radiusM},${lat},${lng});
  nwr["service:vehicle:towing"="yes"](around:${radiusM},${lat},${lng});
);
out center tags 400;`;

  const data = await overpassQuery(query, signal);

  let places: Place[] = (data.elements ?? [])
    .map((el): Place | null => {
      const t = el.tags ?? {};
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (pLat == null || pLng == null) return null;
      const listed = osmServices(t);
      return {
        id: `osm-${el.type}-${el.id}`,
        name: t.name || t.brand || `Unnamed ${osmKind(t).toLowerCase()}`,
        lat: pLat,
        lng: pLng,
        distanceKm: haversineKm(lat, lng, pLat, pLng),
        address: osmAddress(t),
        phone: t.phone || t["contact:phone"] || null,
        website: t.website || t["contact:website"] || null,
        openingHours: t.opening_hours || null,
        kind: osmKind(t),
        brand: t.brand || null,
        listedServices: listed,
        capability: category === "all" || listed.includes(category) ? "listed" : "unverified",
        rating: null,
        ratingCount: null,
        source: "openstreetmap",
        sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      };
    })
    .filter((p): p is Place => p !== null);

  // Parts shops are only useful for battery searches; dealers only for authorised-service searches.
  places = places.filter((p) => {
    if (p.kind === "Car parts") return category === "battery_specialist" || category === "all";
    if (p.kind === "Car dealer") return category === "authorized_service" || category === "all";
    return true;
  });

  if (category === "authorized_service" && make) {
    const mk = make.toLowerCase().split(" ")[0];
    places = places.map((p) => {
      const brandMatch = `${p.name} ${p.brand ?? ""}`.toLowerCase().includes(mk);
      return brandMatch ? { ...p, capability: "listed" as const } : { ...p, capability: "unverified" as const };
    });
  }

  // Sort: explicitly listed first, then by distance
  places.sort((a, b) => (a.capability === b.capability ? a.distanceKm - b.distanceKm : a.capability === "listed" ? -1 : 1));

  return {
    places: places.slice(0, 80),
    provider: "openstreetmap",
    attribution: "Place data © OpenStreetMap contributors (ODbL). Ratings are not available from OpenStreetMap.",
    note:
      category === "towing"
        ? "Towing data in OpenStreetMap is sparse. For emergencies, call your insurer's roadside assistance or the national emergency number 112."
        : undefined,
  };
}

// ------------------------------------------------------------------ Google
const GOOGLE_TYPES: Partial<Record<RepairCategory | "all", string[]>> = {
  all: ["car_repair"],
  general_mechanic: ["car_repair"],
  body_shop: ["car_repair"],
  tyre_shop: ["car_repair"],
  battery_specialist: ["car_repair"],
  ac_repair: ["car_repair"],
  auto_electrician: ["car_repair"],
  glass_repair: ["car_repair"],
  authorized_service: ["car_dealer"],
  towing: ["car_repair"],
};

async function searchGoogle(lat: number, lng: number, radiusM: number, category: RepairCategory | "all", key: string, signal: AbortSignal): Promise<PlacesResult> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.types,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri",
    },
    body: JSON.stringify({
      includedTypes: GOOGLE_TYPES[category] ?? ["car_repair"],
      maxResultCount: 20,
      rankPreference: "DISTANCE",
      locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusM } },
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
  });
  if (!res.ok) throw new Error(`google_http_${res.status}`);
  const data = (await res.json()) as {
    places?: {
      id: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
      rating?: number;
      userRatingCount?: number;
      types?: string[];
      nationalPhoneNumber?: string;
      websiteUri?: string;
      googleMapsUri?: string;
    }[];
  };
  const places: Place[] = (data.places ?? [])
    .filter((p) => p.location)
    .map((p) => ({
      id: `g-${p.id}`,
      name: p.displayName?.text ?? "Unnamed",
      lat: p.location!.latitude,
      lng: p.location!.longitude,
      distanceKm: haversineKm(lat, lng, p.location!.latitude, p.location!.longitude),
      address: p.formattedAddress ?? null,
      phone: p.nationalPhoneNumber ?? null,
      website: p.websiteUri ?? null,
      openingHours: null,
      kind: p.types?.includes("car_dealer") ? "Car dealer" : "Car repair",
      brand: null,
      listedServices: p.types?.includes("car_repair") ? ["general_mechanic"] : [],
      capability: category === "all" || category === "general_mechanic" ? "listed" : "unverified",
      rating: p.rating ?? null,
      ratingCount: p.userRatingCount ?? null,
      source: "google" as const,
      sourceUrl: p.googleMapsUri ?? null,
    }));
  return {
    places,
    provider: "google",
    attribution: "Place data and ratings © Google Maps. Specialty capability is not verified.",
  };
}

export async function searchRepairPlaces(opts: {
  lat: number;
  lng: number;
  radiusKm: number;
  category: RepairCategory | "all";
  make?: string;
  signal: AbortSignal;
}): Promise<PlacesResult> {
  const radiusM = Math.round(opts.radiusKm * 1000);
  const googleKey = process.env.GOOGLE_PLACES_API_KEY;
  if (process.env.PLACES_PROVIDER === "google" && googleKey) {
    try {
      return await searchGoogle(opts.lat, opts.lng, radiusM, opts.category, googleKey, opts.signal);
    } catch (e) {
      opts.signal.throwIfAborted();
      console.error("[places] google failed, falling back to OSM:", e instanceof Error ? e.message : "unknown");
    }
  }
  return searchOsm(opts.lat, opts.lng, radiusM, opts.category, opts.make, opts.signal);
}
