import { NextResponse, type NextRequest } from "next/server";
import { getUserForApi } from "@/lib/auth";
import { searchRepairPlaces } from "@/lib/places";
import { RADIUS_OPTIONS_KM, REPAIR_CATEGORIES, type RepairCategory } from "@/lib/constants";
import { jsonError } from "@/lib/api-helpers";

/**
 * GET /api/places?lat=..&lng=..&radius=10&category=tyre_shop&make=Toyota
 * Searches real repair places near the user. Coordinates are not stored or logged.
 */
export async function GET(request: NextRequest) {
  const ctx = await getUserForApi();
  if (!ctx) return jsonError("Please sign in.", 401);

  const sp = request.nextUrl.searchParams;
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  const radius = Number(sp.get("radius") ?? 10);
  const categoryRaw = sp.get("category") ?? "all";
  const make = (sp.get("make") ?? "").slice(0, 60) || undefined;

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return jsonError("Invalid location.", 400);
  }
  if (!(RADIUS_OPTIONS_KM as readonly number[]).includes(radius)) return jsonError("Invalid radius.", 400);
  const valid = categoryRaw === "all" || REPAIR_CATEGORIES.some((c) => c.value === categoryRaw);
  if (!valid) return jsonError("Invalid category.", 400);

  try {
    const result = await searchRepairPlaces({
      lat,
      lng,
      radiusKm: radius,
      category: categoryRaw as RepairCategory | "all",
      make,
      signal: request.signal,
    });
    return NextResponse.json(result);
  } catch (e) {
    const busy = e instanceof Error && e.message === "osm_busy";
    return jsonError(
      busy
        ? "The free map-data service is busy. Please try again in a minute or use a smaller radius."
        : "Could not load nearby places right now. Please try again.",
      busy ? 503 : 502
    );
  }
}
