"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import type { Place } from "@/lib/places";

/** Monochrome CSS markers (avoids Leaflet's default PNG icons, which break with bundlers). */
const placeIcon = L.divIcon({ className: "", html: '<div class="marker-pin"></div>', iconSize: [14, 14], iconAnchor: [7, 7] });
const activeIcon = L.divIcon({ className: "", html: '<div class="marker-pin active"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
const youIcon = L.divIcon({ className: "", html: '<div class="marker-you"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });

function FitView({ center, radiusKm }: { center: [number, number]; radiusKm: number }) {
  const map = useMap();
  useEffect(() => {
    const bounds = L.latLng(center).toBounds(radiusKm * 2000);
    map.fitBounds(bounds, { padding: [20, 20] });
  }, [map, center, radiusKm]);
  return null;
}

function FlyTo({ place }: { place: Place | null }) {
  const map = useMap();
  useEffect(() => {
    if (place) map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
  }, [map, place]);
  return null;
}

export default function RepairMap({
  center,
  radiusKm,
  places,
  selected,
  onSelect,
}: {
  center: [number, number];
  radiusKm: number;
  places: Place[];
  selected: Place | null;
  onSelect: (p: Place) => void;
}) {
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom className="mono-map h-full w-full" attributionControl>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <FitView center={center} radiusKm={radiusKm} />
      <FlyTo place={selected} />
      <Circle center={center} radius={radiusKm * 1000} pathOptions={{ color: "#ffffff", weight: 1, opacity: 0.5, fillOpacity: 0.03 }} />
      <Marker position={center} icon={youIcon} title="Your location">
        <Popup>Your location</Popup>
      </Marker>
      {places.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={selected?.id === p.id ? activeIcon : placeIcon}
          title={p.name}
          eventHandlers={{ click: () => onSelect(p) }}
        >
          <Popup>
            <strong>{p.name}</strong>
            <br />
            {p.kind} · {p.distanceKm.toFixed(1)} km
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
