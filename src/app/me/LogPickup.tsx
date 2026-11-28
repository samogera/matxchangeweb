"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Collectors log what they picked up, right from their phone. Tap-first, minimal typing. */
export default function LogPickup({ materials, yards }: { materials: { id: string; name: string }[]; yards: { id: string; name: string }[] }) {
  const router = useRouter();
  const [mat, setMat] = useState<string | null>(null);
  const [kgv, setKg] = useState("");
  const [place, setPlace] = useState("");
  const [yard, setYard] = useState("");
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);
  const quick = [5, 10, 25, 50, 100];

  function locate() {
    if (!navigator.geolocation) return setMsg({ err: "This phone can't share location." });
    navigator.geolocation.getCurrentPosition((p) => setGeo({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }),
      () => setMsg({ err: "Location is off. You can still type the place." }), { enableHighAccuracy: true, timeout: 10000 });
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(kgv);
    if (!mat) return setMsg({ err: "Choose what you collected." });
    if (!(n > 0)) return setMsg({ err: "Enter roughly how many kilos." });
    setBusy(true); setMsg(null);
    const m = materials.find((x) => x.id === mat);
    const { error } = await supabaseBrowser().from("pickups").insert({
      material_id: m ? m.id : null, material_text: m ? m.name : mat, est_kg: n, location_name: place || null,
      org_id: yard || null, lat: geo?.lat ?? null, lng: geo?.lng ?? null,
    });
    setBusy(false);
    if (error) return setMsg({ err: error.message });
    setMsg({ ok: `Logged ${n} kg of ${m?.name ?? mat}. Sell it at a MatXchange yard to get paid.` });
    setKg(""); setMat(null); setPlace(""); setGeo(null);
    router.refresh();
  }

  return (
    <form className="card pickup" onSubmit={save}>
      <div className="card-head"><h2>Log a pickup</h2><span className="spacer" /><span className="pill good">Takes 10 seconds</span></div>
      <span className="authx-label">What did you collect?</span>
      <div className="choice">
        {materials.slice(0, 10).map((m) => <button key={m.id} type="button" aria-pressed={mat === m.id} onClick={() => setMat(m.id)}>{m.name}</button>)}
        {!materials.length && ["PET bottles", "Cardboard", "Scrap metal", "Glass", "Mixed plastic"].map((m) => <button key={m} type="button" aria-pressed={mat === m} onClick={() => setMat(m)}>{m}</button>)}
      </div>
      <span className="authx-label" style={{ marginTop: "1rem" }}>About how many kilos?</span>
      <div className="choice">
        {quick.map((q) => <button key={q} type="button" aria-pressed={kgv === String(q)} onClick={() => setKg(String(q))}>{q} kg</button>)}
        <input className="kg-in" inputMode="decimal" value={kgv} onChange={(e) => setKg(e.target.value)} placeholder="Other" aria-label="Kilos" />
      </div>
      <div className="grid-form" style={{ marginTop: "1rem" }}>
        <label>Where<input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="e.g. Gikomba market" /></label>
        <label>Selling to (optional)
          <select value={yard} onChange={(e) => setYard(e.target.value)}><option value="">Not sure yet</option>{yards.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select>
        </label>
      </div>
      <div className="row" style={{ marginTop: ".9rem", gap: ".6rem", flexWrap: "wrap" }}>
        <button type="button" className="secondary" onClick={locate}>{geo ? "Location added ✓" : "Add my location"}</button>
        <span className="spacer" />
        <button className="big" disabled={busy}>{busy ? "Saving…" : "Log pickup"}</button>
      </div>
      {msg?.ok && <div className="msg ok" role="status">{msg.ok}</div>}
      {msg?.err && <div className="msg err" role="alert">{msg.err}</div>}
    </form>
  );
}
