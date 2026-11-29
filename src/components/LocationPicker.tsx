"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LMap, Marker } from "leaflet";

// Pick a place by searching an address, using the device's location, or tapping the map. Fills hidden
// lat/lng inputs and, when it can, the form's ward and county fields. Search and address lookup use
// OpenStreetMap data through Photon (no key needed), limited to Kenya.
type Hit = { lat: number; lng: number; title: string; sub: string; ward: string; county: string };
const KE_BBOX = "33.9,-4.8,41.95,5.05";
const NAIROBI: [number, number] = [-1.2864, 36.8172];

function toHit(f: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }): Hit {
  const p = f.properties;
  const county = (p.county ?? p.state ?? "").replace(/\s+County$/i, "");
  const ward = p.district ?? p.locality ?? p.suburb ?? p.city_district ?? "";
  const title = p.name ?? [p.housenumber, p.street].filter(Boolean).join(" ") ?? "Pinned place";
  const sub = [p.street && p.name ? p.street : null, ward || null, p.city && p.city !== county ? p.city : null, county || null].filter(Boolean).join(", ");
  return { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], title: title || "Pinned place", sub, ward, county };
}

export default function LocationPicker({ lat, lng, required, disabled, height = 240 }: { lat?: number | null; lng?: number | null; required?: boolean; disabled?: boolean; height?: number }) {
  const [pos, setPos] = useState<[number, number] | null>(lat != null && lng != null ? [Number(lat), Number(lng)] : null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState<"search" | "gps" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const pin = useRef<Marker | null>(null);
  const place = useRef<(p: [number, number], zoom?: boolean) => void>(() => {});

  // Fill the form's ward and county inputs (only those that exist) from an address.
  const fillAddress = (h: Pick<Hit, "ward" | "county">) => {
    const form = wrap.current?.closest("form");
    if (!form) return;
    const set = (name: string, v: string) => {
      const el = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
      if (!el || !v || el.disabled) return;
      if (el instanceof HTMLSelectElement) { const o = [...el.options].find((x) => x.value.toLowerCase() === v.toLowerCase() || x.text.toLowerCase() === v.toLowerCase()); if (o) el.value = o.value; }
      else el.value = v;
    };
    set("ward", h.ward); set("county", h.county);
  };

  const reverse = async (p: [number, number]) => {
    try {
      const r = await fetch(`https://photon.komoot.io/reverse?lat=${p[0]}&lon=${p[1]}&limit=1`);
      const j = await r.json();
      if (j.features?.[0]) { const h = toHit(j.features[0]); setLabel([h.title, h.sub].filter(Boolean).join(", ")); fillAddress(h); }
    } catch { /* the pin still counts without an address */ }
  };

  useEffect(() => {
    let alive = true;
    let ro: ResizeObserver | null = null;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!alive || !box.current || map.current) return;
      const m = L.map(box.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false }).setView(pos ?? NAIROBI, pos ? 16 : 11);
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Map &copy; Esri, OpenStreetMap contributors" }).addTo(m);
      L.control.zoom({ position: "bottomright" }).addTo(m);
      const icon = L.divIcon({ className: "lp-pin", html: "<span></span>", iconSize: [28, 38], iconAnchor: [14, 36] });
      place.current = (p, zoom) => {
        setPos(p);
        if (!pin.current) {
          pin.current = L.marker(p, { icon, draggable: !disabled }).addTo(m);
          pin.current.on("dragend", () => { const ll = pin.current!.getLatLng(); setPos([ll.lat, ll.lng]); reverse([ll.lat, ll.lng]); });
        } else pin.current.setLatLng(p);
        if (zoom) m.flyTo(p, Math.max(m.getZoom(), 16), { duration: 0.6 });
      };
      if (pos) place.current(pos);
      if (!disabled) m.on("click", (e) => { const p: [number, number] = [e.latlng.lat, e.latlng.lng]; place.current(p); reverse(p); });
      map.current = m;
      // Maps inside closed panels start at zero size; redraw when they open.
      ro = new ResizeObserver(() => { m.invalidateSize(); if (pin.current) m.setView(pin.current.getLatLng(), m.getZoom(), { animate: false }); });
      ro.observe(box.current);
    })();
    return () => { alive = false; ro?.disconnect(); map.current?.remove(); map.current = null; pin.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Search as you type, after a short pause.
  useEffect(() => {
    if (q.trim().length < 3) { setHits([]); return; }
    const t = setTimeout(async () => {
      setBusy("search");
      try {
        const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en&bbox=${KE_BBOX}&lat=${pos?.[0] ?? NAIROBI[0]}&lon=${pos?.[1] ?? NAIROBI[1]}`);
        const j = await r.json();
        setHits((j.features ?? []).map(toHit));
        setMsg(j.features?.length ? null : "No matches. Try a nearby landmark, estate or road, or tap the map.");
      } catch { setMsg("Search isn't reachable right now. Tap the map to place the pin."); }
      setBusy(null);
    }, 350);
    return () => clearTimeout(t);
  }, [q, pos]);

  const choose = (h: Hit) => {
    place.current([h.lat, h.lng], true);
    setLabel([h.title, h.sub].filter(Boolean).join(", "));
    fillAddress(h); setHits([]); setQ(""); setMsg(null);
  };

  const gps = () => {
    if (!navigator.geolocation) { setMsg("Location isn't available on this device."); return; }
    setBusy("gps"); setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { const at: [number, number] = [p.coords.latitude, p.coords.longitude]; place.current(at, true); reverse(at); setBusy(null); setMsg(`Pinned where you are, accurate to about ${Math.round(p.coords.accuracy)} m. Drag the pin to adjust.`); },
      () => { setBusy(null); setMsg("Couldn't get your location. Allow location access in your browser, or search for the place."); },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  return (
    <div className="lp" ref={wrap}>
      <input type="hidden" name="lat" value={pos ? pos[0].toFixed(6) : ""} />
      <input type="hidden" name="lng" value={pos ? pos[1].toFixed(6) : ""} />
      {!disabled && (
        <div className="lp-bar">
          <div className="lp-search">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a place, road, estate or building"
              aria-label="Search for the location" autoComplete="off" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (hits[0]) choose(hits[0]); } }} />
            {busy === "search" && <span className="lp-spin" aria-hidden="true" />}
            {hits.length > 0 && (
              <ul className="lp-hits" role="listbox">
                {hits.map((h, i) => (
                  <li key={i}><button type="button" onClick={() => choose(h)}><b>{h.title}</b><span>{h.sub}</span></button></li>
                ))}
              </ul>
            )}
          </div>
          <button type="button" className="secondary lp-gps" onClick={gps} disabled={busy === "gps"}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><circle cx="12" cy="12" r="7.5" fill="none" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" /></svg>
            {busy === "gps" ? "Finding you…" : "Use my location"}
          </button>
        </div>
      )}
      <div className="lp-map" ref={box} style={{ height }} />
      <p className="lp-status" role="status">
        {msg ?? (pos ? <>{label ?? "Pinned"} <span className="lp-coords">{pos[0].toFixed(5)}, {pos[1].toFixed(5)}</span></> : disabled ? "No location set." : `Search, use your location, or tap the map to drop a pin.${required ? " A location is needed." : ""}`)}
      </p>
    </div>
  );
}
