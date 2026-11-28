"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { supabaseBrowser } from "@/lib/supabase/client";

export type MapVehicle = { id: string; reg_no: string; lat: number | null; lng: number | null; status: string; label?: string };
export type MapPlace = { lat: number; lng: number; label: string; kind: "origin" | "destination" | "site" | "yard" | "recycler" | "report" };

const NAIROBI: [number, number] = [-1.2864, 36.8172];

/**
 * Light basemap with trucks (live via Realtime), places and an optional travelled route.
 * Leaflet is loaded on the client only.
 */
export default function LiveMap({
  vehicles = [], places = [], route = [], dots = [], height = 420, live = true, focusId,
}: { vehicles?: MapVehicle[]; places?: MapPlace[]; route?: [number, number][]; dots?: [number, number][]; height?: number; live?: boolean; focusId?: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView(NAIROBI, 11);
      L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 19, subdomains: "abcd",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
      }).addTo(map);

      const truckIcon = (status: string, focus: boolean) => L.divIcon({
        className: "",
        html: `<div class="map-truck ${status} ${focus ? "focus" : ""}"><svg viewBox="0 0 24 24"><path d="M2 6h11v9H2zM13 9h5l4 4v2h-9zM6 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4"/></svg></div>`,
        iconSize: [34, 34], iconAnchor: [17, 17],
      });
      const placeIcon = (kind: string) => L.divIcon({ className: "", html: `<div class="map-place ${kind}"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] });

      const bounds: [number, number][] = [];
      if (route.length > 1) {
        L.polyline(route, { color: "#9a5418", weight: 4, opacity: 0.9 }).addTo(map);
        bounds.push(...route);
      }
      dots.forEach(([lat, lng]) => {
        L.circleMarker([lat, lng], { radius: 4, color: "#9a5418", weight: 1, fillColor: "#c77a35", fillOpacity: 0.55 }).addTo(map);
        bounds.push([lat, lng]);
      });
      places.forEach((p) => {
        L.marker([p.lat, p.lng], { icon: placeIcon(p.kind) }).addTo(map).bindTooltip(p.label, { direction: "top", offset: [0, -8] });
        bounds.push([p.lat, p.lng]);
      });
      const markers = new Map<string, ReturnType<typeof L.marker>>();
      vehicles.forEach((v) => {
        if (v.lat == null || v.lng == null) return;
        const m = L.marker([v.lat, v.lng], { icon: truckIcon(v.status, v.id === focusId) }).addTo(map)
          .bindTooltip(v.label ?? v.reg_no, { direction: "top", offset: [0, -16] });
        markers.set(v.id, m);
        bounds.push([v.lat, v.lng]);
      });
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      else if (bounds.length === 1) map.setView(bounds[0], 13);

      let channel: ReturnType<ReturnType<typeof supabaseBrowser>["channel"]> | null = null;
      if (live && vehicles.length) {
        const db = supabaseBrowser();
        channel = db.channel(`fleet-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "vehicles" }, (p) => {
            const v = p.new as { id: string; last_lat: number | null; last_lng: number | null };
            const m = markers.get(v.id);
            if (m && v.last_lat != null && v.last_lng != null) m.setLatLng([Number(v.last_lat), Number(v.last_lng)]);
          })
          .subscribe();
      }
      cleanup = () => {
        if (channel) supabaseBrowser().removeChannel(channel);
        map.remove();
      };
    })();
    return () => { cancelled = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(vehicles), JSON.stringify(places), JSON.stringify(route), JSON.stringify(dots), focusId, live]);

  return <div ref={el} className="map" style={{ height }} />;
}
