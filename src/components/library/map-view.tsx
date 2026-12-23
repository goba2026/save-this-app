"use client";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixedIcon, MapPinOffIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { itemCoordinates } from "@/lib/items/location";
import type { Item } from "@/lib/items/types";

// Clean, minimal map styles from CARTO (free, built on OpenStreetMap data).
const TILES = {
  light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
};
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const NYC: L.LatLngTuple = [40.7359, -73.9911];

export default function MapView({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const meRef = useRef<L.CircleMarker | null>(null);
  const onOpenRef = useRef(onOpen);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    onOpenRef.current = onOpen;
  }, [onOpen]);

  const placed = useMemo(
    () => items.flatMap((item) => {
      const c = itemCoordinates(item.metadata);
      return c ? [{ item, ...c }] : [];
    }),
    [items],
  );

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: false, attributionControl: true }).setView(NYC, 12);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Match the map style to light/dark mode.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    tilesRef.current?.remove();
    tilesRef.current = L.tileLayer(resolvedTheme === "dark" ? TILES.dark : TILES.light, {
      attribution: ATTRIBUTION,
      subdomains: "abcd",
      maxZoom: 20,
    }).addTo(map);
  }, [resolvedTheme]);

  // Show a pin for each item with a location, and zoom to fit them.
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    for (const { item, lat, lng } of placed) {
      const icon = L.divIcon({
        className: "",
        html: `<span class="map-pin" data-type="${item.type}"${item.favorite ? " data-favorite" : ""}></span>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const label = document.createElement("span");
      label.textContent = item.title;
      L.marker([lat, lng], { icon, title: item.title, keyboard: true })
        .bindTooltip(label, { direction: "top", offset: [0, -10], className: "map-tooltip" })
        .on("click", () => onOpenRef.current(item))
        .addTo(layer);
    }
    if (placed.length === 1) map.setView([placed[0].lat, placed[0].lng], 15);
    else if (placed.length > 1) map.fitBounds(L.latLngBounds(placed.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 15 });
  }, [placed]);

  function locateMe() {
    if (!navigator.geolocation) return toast.error("Your browser can't share its location");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const map = mapRef.current;
        if (!map) return;
        const here: L.LatLngTuple = [coords.latitude, coords.longitude];
        meRef.current?.remove();
        meRef.current = L.circleMarker(here, { radius: 7, color: "#fff", weight: 2, fillColor: "#0ea5e9", fillOpacity: 1 }).addTo(map);
        map.setView(here, 15);
      },
      () => toast.error("Couldn't get your location. Check your browser's location permission."),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="relative mt-4 overflow-hidden rounded-xl border">
      <div ref={containerRef} className="h-[65vh] min-h-96 w-full bg-muted" />
      <button
        type="button"
        onClick={locateMe}
        className="absolute top-3 right-3 z-[400] flex h-8 items-center gap-1.5 rounded-lg border bg-background/90 px-2.5 text-xs font-medium shadow-sm backdrop-blur hover:bg-background"
      >
        <LocateFixedIcon className="size-3.5" />
        Near me
      </button>
      <p className="absolute top-3 left-3 z-[400] rounded-lg border bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm backdrop-blur">
        {placed.length} of {items.length} on the map
      </p>
      {placed.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center p-6">
          <div className="max-w-xs rounded-xl border bg-background/95 p-4 text-center shadow-sm backdrop-blur">
            <MapPinOffIcon className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">No places here yet</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Restaurants and places show up when you save them from Google Maps or Apple Maps, or from pages that list an address.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
