"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GoogleRepairMap from "@/components/google-repair-map";
import { Icon } from "@/components/icons";
import { Alert, Badge, Button, Field, Input, Select, Skeleton, Spinner, btn, cn } from "@/components/ui";
import { labelOf, RADIUS_OPTIONS_KM, REPAIR_CATEGORIES } from "@/lib/constants";
import type { Place, PlacesResult } from "@/lib/places";

// Leaflet touches `window`, so the map is only rendered in the browser.
const RepairMap = dynamic(() => import("@/components/repair-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

type LocState =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "ready"; lat: number; lng: number; source: "gps" | "manual" }
  | { kind: "error"; message: string };

const SERVICE_LABEL = (v: string) => labelOf(REPAIR_CATEGORIES, v);

export function RepairFinder({ initialCategory, vehicleMake }: { initialCategory: string; vehicleMake: string | null }) {
  const [loc, setLoc] = useState<LocState>({ kind: "idle" });
  const [radius, setRadius] = useState<number>(10);
  const [category, setCategory] = useState(initialCategory);
  const [result, setResult] = useState<PlacesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Place | null>(null);
  const [onlyListed, setOnlyListed] = useState(false);
  const [manual, setManual] = useState({ lat: "", lng: "" });

  const activeSearch = useRef<AbortController | null>(null);
  useEffect(() => () => activeSearch.current?.abort(), []);

  /** Query the server for places. Called from event handlers whenever location/radius/category change. */
  const search = useCallback(async (where: { lat: number; lng: number }, radiusKm: number, cat: string) => {
    activeSearch.current?.abort();
    const controller = new AbortController();
    activeSearch.current = controller;
    setLoading(true);
    setError(null);
    setSelected(null);
    try {
      const qs = new URLSearchParams({
        lat: where.lat.toFixed(5),
        lng: where.lng.toFixed(5),
        radius: String(radiusKm),
        category: cat,
      });
      if (vehicleMake) qs.set("make", vehicleMake);
      const res = await fetch(`/api/places?${qs}`, { signal: controller.signal });
      const data = (await res.json().catch(() => ({}))) as PlacesResult & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Search failed.");
      if (!controller.signal.aborted) setResult(data);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Search failed.");
      setResult(null);
    } finally {
      if (activeSearch.current === controller && !controller.signal.aborted) setLoading(false);
    }
  }, [vehicleMake]);

  function setReadyLocation(lat: number, lng: number, source: "gps" | "manual") {
    setLoc({ kind: "ready", lat, lng, source });
    void search({ lat, lng }, radius, category);
  }
  function changeRadius(r: number) {
    setRadius(r);
    if (loc.kind === "ready") void search(loc, r, category);
  }
  function changeCategory(c: string) {
    setCategory(c);
    if (loc.kind === "ready") void search(loc, radius, c);
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setLoc({ kind: "error", message: "Your browser does not support location. Enter coordinates below." });
      return;
    }
    setLoc({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => setReadyLocation(pos.coords.latitude, pos.coords.longitude, "gps"),
      (err) =>
        setLoc({
          kind: "error",
          message:
            err.code === err.PERMISSION_DENIED
              ? "Location permission was denied. Allow location for this site in your browser settings, or enter coordinates below."
              : err.code === err.TIMEOUT
                ? "Getting your location timed out. Try again or enter coordinates below."
                : "Your location is unavailable. Enter coordinates below.",
        }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }


  const places = useMemo(
    () => (result?.places ?? []).filter((place) => !onlyListed || place.capability === "listed"),
    [result, onlyListed]
  );
  const center: [number, number] | null = loc.kind === "ready" ? [loc.lat, loc.lng] : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-2xl border border-white/12 p-4 md:grid-cols-[1fr_auto_auto] md:items-end">
        <Field label="Repair specialty" name="category">
          <Select id="category" value={category} onChange={(e) => changeCategory(e.target.value)}>
            <option value="all">All repair places</option>
            {REPAIR_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm text-white/80">Radius</legend>
          <div className="flex gap-1" role="radiogroup">
            {RADIUS_OPTIONS_KM.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={radius === r}
                onClick={() => changeRadius(r)}
                className={cn(
                  "h-11 rounded-xl border px-3.5 text-sm",
                  radius === r ? "border-white bg-white text-black" : "border-white/15 text-white/70 hover:border-white/50"
                )}
              >
                {r} km
              </button>
            ))}
          </div>
        </fieldset>
        <Button onClick={locate} disabled={loc.kind === "locating"} variant={loc.kind === "ready" ? "secondary" : "primary"}>
          {loc.kind === "locating" ? <Spinner /> : <Icon name="location" className="h-4 w-4" />}
          {loc.kind === "ready" ? "Update location" : "Use my location"}
        </Button>
      </div>

      {loc.kind === "idle" && (
        <Alert title="Location needed">
          Motive AI asks your browser for your location only to search nearby. It is not saved to your account.
        </Alert>
      )}
      {loc.kind === "error" && <Alert tone="warning">{loc.message}</Alert>}
      {(loc.kind === "error" || loc.kind === "idle") && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const lat = Number(manual.lat);
            const lng = Number(manual.lng);
            if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && manual.lat && manual.lng) {
              setReadyLocation(lat, lng, "manual");
            } else {
              setLoc({ kind: "error", message: "Enter a valid latitude (−90 to 90) and longitude (−180 to 180)." });
            }
          }}
        >
          <Field label="Latitude" name="lat">
            <Input id="lat" inputMode="decimal" placeholder="17.3850" value={manual.lat} onChange={(e) => setManual((m) => ({ ...m, lat: e.target.value }))} className="w-36" />
          </Field>
          <Field label="Longitude" name="lng">
            <Input id="lng" inputMode="decimal" placeholder="78.4867" value={manual.lng} onChange={(e) => setManual((m) => ({ ...m, lng: e.target.value }))} className="w-36" />
          </Field>
          <Button type="submit" variant="secondary">
            Search here
          </Button>
        </form>
      )}

      {center && (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="h-[55vh] min-h-[360px] overflow-hidden rounded-2xl border border-white/12">
            {result?.provider === "google" ? (
              <GoogleRepairMap center={center} radiusKm={radius} places={places} selected={selected} onSelect={setSelected} />
            ) : (
              <RepairMap center={center} radiusKm={radius} places={places} selected={selected} onSelect={setSelected} />
            )}
          </div>

          <div className="flex max-h-[70vh] flex-col rounded-2xl border border-white/12">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 p-4">
              <p className="text-sm text-white/70" aria-live="polite">
                {loading ? "Searching…" : `${places.length} place${places.length === 1 ? "" : "s"} within ${radius} km`}
              </p>
              {category !== "all" && (
                <label className="flex items-center gap-2 text-xs text-white/60">
                  <input type="checkbox" checked={onlyListed} onChange={(e) => setOnlyListed(e.target.checked)} className="accent-white" />
                  Only places listing this service
                </label>
              )}
            </div>
            <div className="flex-1 overflow-y-auto">
              {error && (
                <div className="p-4">
                  <Alert tone="warning">
                    {error}{" "}
                    <button type="button" className="underline" onClick={() => loc.kind === "ready" && void search(loc, radius, category)}>
                      Retry
                    </button>
                  </Alert>
                </div>
              )}
              {loading && (
                <div className="space-y-2 p-4">
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                </div>
              )}
              {!loading && !error && places.length === 0 && result && (
                <p className="p-4 text-sm text-white/55">
                  No matching places found. Try a bigger radius or “All repair places”.
                </p>
              )}
              <ul className="divide-y divide-white/10">
                {!loading &&
                  places.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(p)}
                        className={cn("w-full p-4 text-left hover:bg-white/[0.03]", selected?.id === p.id && "bg-white/[0.06]")}
                        aria-pressed={selected?.id === p.id}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{p.name}</p>
                            <p className="text-xs text-white/50">
                              {p.kind}
                              {p.address ? ` · ${p.address}` : " · Address not listed"}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm tabular-nums">{p.distanceKm.toFixed(1)} km</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {category !== "all" && (
                            <Badge tone={p.capability === "listed" ? "solid" : "muted"}>
                              {p.capability === "listed" ? "Service listed" : "Capability unverified"}
                            </Badge>
                          )}
                          {p.rating != null && (
                            <Badge tone="default">
                              {p.rating.toFixed(1)} ★{p.ratingCount != null && ` (${p.ratingCount})`}
                            </Badge>
                          )}
                        </div>
                      </button>
                      {selected?.id === p.id && (
                        <div className="space-y-2 px-4 pb-4 text-sm">
                          {p.listedServices.length > 0 && (
                            <p className="text-xs text-white/60">Listed services: {p.listedServices.map(SERVICE_LABEL).join(", ")}</p>
                          )}
                          {p.openingHours && <p className="text-xs text-white/60">Hours: {p.openingHours}</p>}
                          {p.phone && (
                            <p className="text-xs">
                              Phone:{" "}
                              <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="underline">
                                {p.phone}
                              </a>
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2 pt-1">
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={btn("primary", "sm")}
                            >
                              <Icon name="navigate" className="h-4 w-4" /> Directions
                            </a>
                            {p.website && /^https?:\/\//.test(p.website) && (
                              <a href={p.website} target="_blank" rel="noopener noreferrer nofollow" className={btn("secondary", "sm")}>
                                Website
                              </a>
                            )}
                            {p.sourceUrl && (
                              <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className={btn("ghost", "sm")}>
                                Source
                              </a>
                            )}
                          </div>
                          <p className="text-[11px] text-white/40">
                            Listing data comes from {p.source === "google" ? "Google Maps" : "OpenStreetMap"}. Call ahead to confirm the
                            workshop can repair your vehicle — this is not shop-confirmed.
                          </p>
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            </div>
            {result && (
              <div className="border-t border-white/10 p-3 text-[11px] leading-4 text-white/40">
                {result.attribution}
                {result.note && <p className="mt-1 text-white/60">{result.note}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
