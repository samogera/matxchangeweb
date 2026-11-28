"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "leaflet";
import { supabaseBrowser } from "@/lib/supabase/client";

export type MapVehicle = { id: string; reg_no: string; lat: number | null; lng: number | null; status: string; label?: string };
export type MapPlace = { lat: number; lng: number; label: string; kind: "origin" | "destination" | "site" | "yard" | "recycler" | "report" };

const NAIROBI: [number, number] = [-1.2864, 36.8172];
/** Drivers ping roughly every 20 s; we glide between pings over this long so trucks keep moving. */
const GLIDE_MS = 18000;

const bearing = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
};
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * Street map (Google-style colours) with a satellite switch, trucks that glide smoothly
 * between GPS pings and turn to face the way they're driving, places, and travelled routes.
 */
export default function LiveMap({
  vehicles = [], places = [], route = [], planned = [], dots = [], height = 420, live = true, focusId, flush,
}: { vehicles?: MapVehicle[]; places?: MapPlace[]; route?: [number, number][]; planned?: [number, number][]; dots?: [number, number][]; height?: number | string; live?: boolean; focusId?: string; flush?: boolean }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const map = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, zoomSnap: 0.5 }).setView(NAIROBI, 11);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      map.on("focus click", () => map.scrollWheelZoom.enable());
      map.on("blur mouseout", () => map.scrollWheelZoom.disable());

      // Tile sources that need no API key. Esri for streets, light and satellite; OpenStreetMap as a fallback.
      const esri = (svc: string, o: Record<string, unknown> = {}) =>
        L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 19, ...o });
      const osm = () => L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
      const layers: Record<string, ReturnType<typeof L.layerGroup>> = {
        map: L.layerGroup([esri("World_Street_Map", { attribution: "Map &copy; Esri, HERE, Garmin, OpenStreetMap contributors" })]),
        light: L.layerGroup([esri("Canvas/World_Light_Gray_Base", { attribution: "&copy; Esri, HERE, Garmin, OpenStreetMap" }), esri("Canvas/World_Light_Gray_Reference")]),
        sat: L.layerGroup([esri("World_Imagery", { attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" }),
          esri("Reference/World_Boundaries_and_Places"), esri("Reference/World_Transportation", { opacity: 0.7 })]),
      };
      let current = "map";
      let failed = 0;
      layers.map.addTo(map);
      layers.map.eachLayer((t) => t.on("tileerror", () => {
        if (++failed === 6 && current === "map") { map.removeLayer(layers.map); layers.map = L.layerGroup([osm()]); layers.map.addTo(map); }
      }));

      // Map / Light / Satellite switch, like Google Maps
      const Switch = L.Control.extend({
        onAdd() {
          const box = L.DomUtil.create("div", "map-switch");
          box.innerHTML = `<button type="button" aria-pressed="true" data-k="map">Map</button><button type="button" aria-pressed="false" data-k="light">Light</button><button type="button" aria-pressed="false" data-k="sat">Satellite</button>`;
          L.DomEvent.disableClickPropagation(box);
          box.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.addEventListener("click", () => {
            const k = b.dataset.k!;
            if (k === current) return;
            map.removeLayer(layers[current]); layers[k].addTo(map); current = k;
            box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
            el.current?.classList.toggle("sat", k === "sat");
          }));
          return box;
        },
      });
      new Switch({ position: "topright" }).addTo(map);

      const truckIcon = (v: MapVehicle, focus: boolean) => L.divIcon({
        className: "",
        html: `<div class="mt ${v.status} ${focus ? "focus" : ""}" style="--h:0deg"><span class="mt-pulse"></span><span class="mt-dir"></span><span class="mt-body"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7h11v8H2zM13 10h4.5l3.5 3.5V15h-8M6 18a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 6 18M17 18a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6"/></svg></span><span class="mt-tag">${v.reg_no}</span></div>`,
        iconSize: [40, 40], iconAnchor: [20, 20],
      });
      const placeIcon = (kind: string) => L.divIcon({ className: "", html: `<div class="map-pin ${kind}"><span></span></div>`, iconSize: [28, 36], iconAnchor: [14, 34] });

      const bounds: [number, number][] = [];
      if (route.length > 1) {
        L.polyline(route, { color: "#ffffff", weight: 8, opacity: 0.9, lineCap: "round", lineJoin: "round" }).addTo(map);
        L.polyline(route, { color: "#1a73e8", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(map);
        bounds.push(...route);
      }
      if (planned.length > 1) {
        // the road still ahead: dashed, like a navigation preview
        L.polyline(planned, { color: "#232125", weight: 3.5, opacity: 0.85, dashArray: "2 9", lineCap: "round" }).addTo(map);
        bounds.push(...planned);
      }
      dots.forEach(([lat, lng]) => {
        L.circleMarker([lat, lng], { radius: 4.5, color: "#fff", weight: 1.5, fillColor: "#9a5418", fillOpacity: 0.85 }).addTo(map);
        bounds.push([lat, lng]);
      });
      places.forEach((p) => {
        const kind = p.kind === "origin" || p.kind === "site" ? "yard" : p.kind === "destination" ? "recycler" : p.kind;
        L.marker([p.lat, p.lng], { icon: placeIcon(kind), riseOnHover: true }).addTo(map).bindTooltip(p.label, { direction: "top", offset: [0, -32] });
        bounds.push([p.lat, p.lng]);
      });

      type Live = { m: ReturnType<typeof L.marker>; pos: [number, number]; trail: ReturnType<typeof L.polyline>; raf: number };
      const trucks = new Map<string, Live>();
      const setHeading = (lv: Live, deg: number) => {
        const node = lv.m.getElement()?.querySelector<HTMLElement>(".mt");
        if (node) { node.style.setProperty("--h", `${deg}deg`); node.classList.add("has-dir"); }
      };
      vehicles.forEach((v) => {
        if (v.lat == null || v.lng == null) return;
        const pos: [number, number] = [Number(v.lat), Number(v.lng)];
        const m = L.marker(pos, { icon: truckIcon(v, v.id === focusId), zIndexOffset: v.id === focusId ? 1000 : 500 }).addTo(map)
          .bindTooltip(v.label ?? v.reg_no, { direction: "top", offset: [0, -22] });
        const trail = L.polyline([pos], { color: "#9a5418", weight: 4, opacity: 0.55, lineCap: "round" }).addTo(map);
        const lv = { m, pos, trail, raf: 0 };
        trucks.set(v.id, lv);
        if (v.id === focusId && route.length > 1) setHeading(lv, bearing(route[route.length - 2], route[route.length - 1]));
        bounds.push(pos);
      });
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
      else if (bounds.length === 1) map.setView(bounds[0], 14);

      // Recenter button
      const Fit = L.Control.extend({
        onAdd() {
          const b = L.DomUtil.create("button", "map-fit") as HTMLButtonElement;
          b.type = "button"; b.title = "Show everything"; b.setAttribute("aria-label", "Show everything");
          b.innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/></svg>`;
          L.DomEvent.disableClickPropagation(b);
          b.onclick = () => {
            const pts = [...bounds, ...[...trucks.values()].map((t) => t.pos)];
            if (pts.length > 1) map.flyToBounds(pts, { padding: [48, 48], maxZoom: 15, duration: 0.8 });
            else if (pts.length) map.flyTo(pts[0], 14, { duration: 0.8 });
          };
          return b;
        },
      });
      new Fit({ position: "bottomright" }).addTo(map);

      /** Glide a truck to its new position and turn it to face the direction of travel. */
      const moveTo = (lv: Live, to: [number, number]) => {
        cancelAnimationFrame(lv.raf);
        const from = lv.m.getLatLng();
        const a: [number, number] = [from.lat, from.lng];
        if (Math.abs(a[0] - to[0]) + Math.abs(a[1] - to[1]) < 1e-6) return;
        setHeading(lv, bearing(a, to));
        const pts = (lv.trail.getLatLngs() as LatLng[]).slice(-40);
        if (reduce) { lv.m.setLatLng(to); lv.pos = to; lv.trail.setLatLngs([...pts, L.latLng(to)]); return; }
        const t0 = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, (now - t0) / GLIDE_MS), k = ease(t);
          const p: [number, number] = [a[0] + (to[0] - a[0]) * k, a[1] + (to[1] - a[1]) * k];
          lv.m.setLatLng(p); lv.pos = p;
          lv.trail.setLatLngs([...pts, L.latLng(p)]);
          if (focusId && trucks.get(focusId) === lv && !map.getBounds().pad(-0.15).contains(p)) map.panTo(p, { animate: true, duration: 0.6 });
          if (t < 1) lv.raf = requestAnimationFrame(step);
        };
        lv.raf = requestAnimationFrame(step);
      };

      let channel: ReturnType<ReturnType<typeof supabaseBrowser>["channel"]> | null = null;
      if (live && trucks.size) {
        const db = supabaseBrowser();
        channel = db.channel(`fleet-${Math.random().toString(36).slice(2)}`)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "vehicles" }, (p) => {
            const v = p.new as { id: string; last_lat: number | null; last_lng: number | null; status?: string };
            const lv = trucks.get(v.id);
            if (!lv || v.last_lat == null || v.last_lng == null) return;
            moveTo(lv, [Number(v.last_lat), Number(v.last_lng)]);
            const node = lv.m.getElement()?.querySelector<HTMLElement>(".mt");
            if (node && v.status) node.className = node.className.replace(/\b(idle|on_trip|in_transit|maintenance|available|offline)\b/g, "").trim() + " " + v.status;
          })
          .subscribe();
      }
      cleanup = () => {
        trucks.forEach((t) => cancelAnimationFrame(t.raf));
        if (channel) supabaseBrowser().removeChannel(channel);
        map.remove();
      };
    })();
    return () => { cancelled = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(vehicles), JSON.stringify(places), JSON.stringify(route), JSON.stringify(planned), JSON.stringify(dots), focusId, live]);

  return <div ref={el} className={`map gmap${flush ? " flush" : ""}`} style={{ height }} role="region" aria-label="Map" />;
}
