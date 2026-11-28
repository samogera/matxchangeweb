"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

const STEPS: Record<string, [string, string][]> = {
  planned: [["loading", "Start loading"], ["in_transit", "I've departed"]],
  loading: [["in_transit", "I've departed"]],
  in_transit: [["arrived", "I've arrived"]],
  arrived: [["delivered", "Delivered and offloaded"]],
};

// Shares GPS every ~20 s while the page is open, and moves the trip along.
export default function DriverConsole({ tripId, status }: { tripId: string | null; status: string | null }) {
  const router = useRouter();
  const [sharing, setSharing] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const watch = useRef<number | null>(null);
  const lastSent = useRef(0);

  useEffect(() => () => { if (watch.current != null) navigator.geolocation.clearWatch(watch.current); }, []);

  function toggle() {
    setErr(null);
    if (sharing) {
      if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
      watch.current = null;
      setSharing(false);
      return;
    }
    if (!("geolocation" in navigator)) return setErr("This phone does not support GPS in the browser.");
    watch.current = navigator.geolocation.watchPosition(
      async (pos) => {
        if (Date.now() - lastSent.current < 20000) return;
        lastSent.current = Date.now();
        const speed = pos.coords.speed != null ? pos.coords.speed * 3.6 : null;
        const { error } = await supabaseBrowser().rpc("record_ping", { p_lat: pos.coords.latitude, p_lng: pos.coords.longitude, p_speed: speed });
        if (error) setErr(error.message);
        else setLast(new Date().toLocaleTimeString("en-KE"));
      },
      (e) => setErr(e.code === 1 ? "Location permission was denied. Allow location for this site in your browser settings." : e.message),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 },
    );
    setSharing(true);
  }

  async function step(next: string) {
    if (!tripId) return;
    setBusy(true);
    setErr(null);
    let lat: number | null = null, lng: number | null = null;
    try {
      const pos = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 8000 }));
      lat = pos.coords.latitude; lng = pos.coords.longitude;
    } catch { /* status still updates without a fix */ }
    const { error } = await supabaseBrowser().rpc("set_trip_status", { p_trip: tripId, p_status: next, p_note: null, p_lat: lat, p_lng: lng });
    setBusy(false);
    if (error) setErr(error.message);
    else router.refresh();
  }

  return (
    <div className="drive-actions" style={{ marginTop: "1.25rem" }}>
      {status && STEPS[status]?.map(([next, label]) => (
        <button key={next} className={next === "delivered" ? "accent" : undefined} disabled={busy} onClick={() => step(next)}>{label}</button>
      ))}
      <button className="secondary" onClick={toggle}>{sharing ? "Stop sharing location" : "Share my location"}</button>
      <span className={sharing ? "gps on" : "gps"}>{sharing ? `Sharing GPS${last ? `, last sent ${last}` : ""}` : "Location not shared"}</span>
      {err && <div className="msg err" role="alert">{err}</div>}
    </div>
  );
}
