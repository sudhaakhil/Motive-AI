"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui";
import type { Place } from "@/lib/places";

const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID ||
  (process.env.NODE_ENV === "development" ? "DEMO_MAP_ID" : undefined);

type Coordinate = { lat: number; lng: number };
type GoogleMap = {
  fitBounds: (bounds: object, padding: number) => void;
  panTo: (position: Coordinate) => void;
  getZoom: () => number | undefined;
  setZoom: (zoom: number) => void;
};

type MapsLibrary = {
  Map: new (element: HTMLElement, options: { center: Coordinate; zoom: number; mapId: string }) => GoogleMap;
  Circle: new (options: { center: Coordinate; radius: number; map: GoogleMap }) => {
    getBounds: () => object | null;
    setMap: (map: GoogleMap | null) => void;
  };
};

type MarkerLibrary = {
  AdvancedMarkerElement: new (options: {
    map: GoogleMap;
    position: Coordinate;
    title: string;
    gmpClickable?: boolean;
  }) => HTMLElement & { map: GoogleMap | null };
};

type MapsWindow = Window & {
  google?: { maps: { importLibrary: (library: "maps" | "marker") => Promise<unknown> } };
  gm_authFailure?: () => void;
};

export default function GoogleRepairMap({ center, radiusKm, places, selected, onSelect }: {
  center: [number, number];
  radiusKm: number;
  places: Place[];
  selected: Place | null;
  onSelect: (place: Place) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<{ map: GoogleMap; maps: MapsLibrary; markers: MarkerLibrary }>();
  const [failed, setFailed] = useState(false);
  const [lat, lng] = center;

  useEffect(() => {
    if (!apiKey || !mapId) return;
    const browser = window as MapsWindow;
    const previous = browser.gm_authFailure;
    function handleAuthFailure() {
      setFailed(true);
      previous?.();
    }
    browser.gm_authFailure = handleAuthFailure;
    return () => {
      if (browser.gm_authFailure === handleAuthFailure) browser.gm_authFailure = previous;
    };
  }, []);

  async function initializeMap() {
    if (!mapId) return;
    const api = (window as MapsWindow).google?.maps;
    try {
      if (!api) throw new Error("Maps API unavailable");
      const [maps, markers] = await Promise.all([
        api.importLibrary("maps") as Promise<MapsLibrary>,
        api.importLibrary("marker") as Promise<MarkerLibrary>,
      ]);
      if (!container.current) return;
      const map = new maps.Map(container.current, { center: { lat, lng }, zoom: 13, mapId });
      setLoaded({ map, maps, markers });
    } catch {
      setFailed(true);
    }
  }

  useEffect(() => {
    if (!loaded) return;
    const { map, maps, markers } = loaded;
    const center = { lat, lng };
    const circle = new maps.Circle({ center, radius: radiusKm * 1000, map });
    const location = new markers.AdvancedMarkerElement({ map, position: center, title: "Your location" });
    const bounds = circle.getBounds();
    if (bounds) map.fitBounds(bounds, 20);
    return () => {
      circle.setMap(null);
      location.map = null;
    };
  }, [loaded, lat, lng, radiusKm]);

  useEffect(() => {
    if (!loaded) return;
    const { map, markers } = loaded;
    const pins = places.map((place) => {
      const pin = new markers.AdvancedMarkerElement({
        map,
        position: { lat: place.lat, lng: place.lng },
        title: place.name,
        gmpClickable: true,
      });
      pin.addEventListener("gmp-click", () => onSelect(place));
      return pin;
    });
    return () => {
      for (const pin of pins) pin.map = null;
    };
  }, [loaded, onSelect, places]);

  useEffect(() => {
    if (!loaded || !selected) return;
    loaded.map.panTo({ lat: selected.lat, lng: selected.lng });
    loaded.map.setZoom(Math.max(loaded.map.getZoom() ?? 0, 15));
  }, [loaded, selected]);

  if (!apiKey || !mapId || failed) {
    return (
      <div className="p-4">
        <Alert tone="warning">Google Maps is unavailable. You can open each shop in Google Maps from the results list.</Alert>
      </div>
    );
  }

  return (
    <>
      <Script
        src={`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&auth_referrer_policy=origin&v=weekly`}
        onReady={() => { void initializeMap(); }}
        onError={() => setFailed(true)}
      />
      <div className="h-full w-full" ref={container} aria-label="Map of nearby repair shops" />
    </>
  );
}
