"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Buyer = { org_id: string; name: string; kind: string; ward: string | null; lat: number | null; lng: number | null; phone: string | null; prices: { material: string; cents: number }[]; pays_with: string[]; open_hours: string | null };
const PAY: Record<string, string> = { mpesa: "M-Pesa", airtel: "Airtel Money", bank: "Bank", card: "Card" };
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

/** Log what you picked up in a few taps, and see straight away who buys it, for how much, and how far they are. */
export default function LogPickup({ materials, buyers, myYards }: { materials: { id: string; name: string }[]; buyers: Buyer[]; myYards: string[] }) {
  const router = useRouter();
  const [mat, setMat] = useState<string | null>(null);
  const [kgv, setKg] = useState("");
  const [place, setPlace] = useState("");
  const [yard, setYard] = useState("");
  const [geo, setGeo] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [photos, setPhotos] = useState<{ file: Blob; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);
  const quick = [5, 10, 25, 50, 100];
  const m = materials.find((x) => x.id === mat);
  const n = Number(kgv) || 0;

  // Who buys the chosen material: your own yard first, then best price, then nearest.
  const who = useMemo(() => {
    if (!m) return [];
    return buyers
      .map((b) => ({ b, cents: b.prices.find((p) => p.material === m.name)?.cents ?? null, dist: geo && b.lat != null && b.lng != null ? km(geo, { lat: Number(b.lat), lng: Number(b.lng) }) : null, mine: myYards.includes(b.org_id) }))
      .filter((x) => x.cents != null)
      .sort((a, b) => Number(b.mine) - Number(a.mine) || Number(b.cents) - Number(a.cents) || (a.dist ?? 99) - (b.dist ?? 99))
      .slice(0, 4);
  }, [m, buyers, geo, myYards]);
  const best = Math.max(0, ...who.map((x) => Number(x.cents)));

  // The place is picked up automatically when the form opens, so every pickup has a location for the audit trail.
  function locate(quiet = false) {
    if (!navigator.geolocation) { if (!quiet) setMsg({ err: "This phone can't share location." }); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), acc: Math.round(p.coords.accuracy) }); setLocating(false); },
      () => { setLocating(false); if (!quiet) setMsg({ err: "Location is off. Turn it on, or type the place." }); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  useEffect(() => { locate(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Shrink photos on the phone before upload: quicker on mobile data and enough for an audit.
  async function addPhotos(list: FileList | null) {
    if (!list) return;
    const out: { file: Blob; url: string }[] = [];
    for (const f of Array.from(list).slice(0, 4 - photos.length)) {
      try {
        const bmp = await createImageBitmap(f);
        const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.8));
        if (blob) out.push({ file: blob, url: URL.createObjectURL(blob) });
      } catch { out.push({ file: f, url: URL.createObjectURL(f) }); }
    }
    setPhotos((p) => [...p, ...out].slice(0, 4));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!m) return setMsg({ err: "Choose what you collected." });
    if (!(n > 0)) return setMsg({ err: "Enter roughly how many kilos." });
    setBusy(true); setMsg(null);
    const db = supabaseBrowser();
    const { data: auth } = await db.auth.getUser();
    const paths: string[] = [];
    for (const ph of photos) {
      const path = `${auth.user?.id}/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await db.storage.from("pickup-photos").upload(path, ph.file, { contentType: "image/jpeg" });
      if (upErr) { setBusy(false); return setMsg({ err: "A photo didn't upload. Check your connection and try again." }); }
      paths.push(path);
    }
    const { error } = await db.from("pickups").insert({
      material_id: m.id, material_text: m.name, est_kg: n, location_name: place || null,
      org_id: yard || null, lat: geo?.lat ?? null, lng: geo?.lng ?? null, accuracy_m: geo?.acc ?? null,
      photo_paths: paths, collected_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) return setMsg({ err: error.message });
    const to = buyers.find((b) => b.org_id === yard);
    setMsg({ ok: `Logged ${n} kg of ${m.name}.${to ? ` Take it to ${to.name} to get paid.` : " Sell it at a MatXchange yard to get paid."}` });
    setKg(""); setMat(null); setPlace(""); setYard(""); setPhotos([]);
    router.refresh();
  }

  return (
    <form className="card lpk" onSubmit={save}>
      <div className="card-head"><h2>Log a pickup</h2></div>

      <fieldset>
        <legend><span>1</span>What did you collect?</legend>
        <div className="lpk-mats">
          {materials.map((x) => <button key={x.id} type="button" aria-pressed={mat === x.id} onClick={() => { setMat(x.id); setYard(""); }}>{x.name}</button>)}
        </div>
      </fieldset>

      <fieldset>
        <legend><span>2</span>About how many kilos?</legend>
        <div className="lpk-kg">
          {quick.map((q) => <button key={q} type="button" aria-pressed={kgv === String(q)} onClick={() => setKg(String(q))}>{q}</button>)}
          <label><input inputMode="decimal" value={quick.includes(n) ? "" : kgv} onChange={(e) => setKg(e.target.value)} placeholder="Other" aria-label="Kilos" /><span>kg</span></label>
        </div>
      </fieldset>

      {m && (
        <fieldset>
          <legend><span>3</span>Who buys {m.name.toLowerCase()}</legend>
          {who.length ? (
            <ul className="lpk-buyers">
              {who.map(({ b, cents, dist, mine }) => (
                <li key={b.org_id}>
                  <button type="button" aria-pressed={yard === b.org_id} onClick={() => setYard(yard === b.org_id ? "" : b.org_id)}>
                    <span className="lpk-b-main">
                      <b>{b.name}</b>
                      <span>{[mine ? "Your yard" : b.kind === "aggregator" ? "Aggregator" : "Yard", b.ward, dist != null ? `${dist < 1 ? "<1" : dist.toFixed(1)} km away` : null].filter(Boolean).join(" · ")}</span>
                      <span>Pays by {b.pays_with.length ? b.pays_with.map((p) => PAY[p] ?? p).join(", ") : "cash"}{b.open_hours ? ` · ${b.open_hours}` : ""}</span>
                    </span>
                    <span className="lpk-b-price">
                      <b>KES {(Number(cents) / 100).toLocaleString("en-KE", { maximumFractionDigits: 1 })}<small>/kg</small></b>
                      {n > 0 && <span>≈ KES {Math.round((n * Number(cents)) / 100).toLocaleString("en-KE")}</span>}
                      {Number(cents) === best && who.length > 1 && <em>Best price</em>}
                    </span>
                  </button>
                  {b.lat != null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`} target="_blank" rel="noreferrer">Directions</a>}
                </li>
              ))}
            </ul>
          ) : <p className="muted" style={{ margin: 0 }}>No buyer lists a price for this yet. Ask at your nearest yard.</p>}
        </fieldset>
      )}

      <fieldset>
        <legend><span>{m ? 4 : 3}</span>Photo and place</legend>
        <div className="lpk-photos">
          {photos.map((ph, i) => (
            <span key={ph.url} className="lpk-ph">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.url} alt={`Photo ${i + 1}`} />
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
          {photos.length < 4 && (
            <label className="lpk-add">
              <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
              <span>{photos.length ? "Add another" : "Take a photo"}</span>
            </label>
          )}
        </div>
        <p className={`lpk-geo${geo ? " on" : ""}`} role="status">
          {geo ? `Location added (within about ${geo.acc} m)` : locating ? "Finding your location…" : "No location yet."}
          {!geo && !locating && <button type="button" className="linklike" onClick={() => locate()}>Try again</button>}
        </p>
        <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Place name, e.g. Gikomba market (optional)" aria-label="Place name" />
      </fieldset>
      <button className="big lpk-save" disabled={busy}>{busy ? "Saving…" : m && n > 0 ? `Log ${n} kg of ${m.name.toLowerCase()}` : "Log pickup"}</button>
      {msg?.ok && <div className="msg ok" role="status">{msg.ok}</div>}
      {msg?.err && <div className="msg err" role="alert">{msg.err}</div>}
    </form>
  );
}
