"use client";
import { useState } from "react";

/** Fills the latitude and longitude fields of its form from the phone or laptop's location. */
export default function UseMyLocation() {
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="uml">
      <button type="button" className="linklike" onClick={(e) => {
        const form = (e.currentTarget as HTMLButtonElement).form;
        if (!navigator.geolocation || !form) { setMsg("Location isn't available on this device."); return; }
        setMsg("Finding you…");
        navigator.geolocation.getCurrentPosition(
          (p) => {
            (form.elements.namedItem("lat") as HTMLInputElement).value = p.coords.latitude.toFixed(6);
            (form.elements.namedItem("lng") as HTMLInputElement).value = p.coords.longitude.toFixed(6);
            setMsg(`Set to your location, accurate to about ${Math.round(p.coords.accuracy)} m. Save to keep it.`);
          },
          () => setMsg("Couldn't get your location. Allow location access, or type the coordinates."),
          { enableHighAccuracy: true, timeout: 10000 },
        );
      }}>Use my current location</button>
      {msg && <span className="cell-sub" role="status"> {msg}</span>}
    </span>
  );
}
