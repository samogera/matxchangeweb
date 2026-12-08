"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { kes, kesPerKg, kg, normalisePhone } from "@/lib/format";
import type { PricedMaterial } from "@/lib/data";
import ReceiptSlip, { type ReceiptData } from "@/components/receipt/ReceiptSlip";
import ShareReceipt from "@/components/receipt/ShareReceipt";
import UsbScale from "./UsbScale";

type Collector = { id: string; full_name: string; phone: string };
type Line = { key: string; material_id: string; weight_kg: number; reading_id?: string; source?: string };
type Reading = { id: string; weight_kg: number; read_at: string };
type Receipt = { receipt_no: string; total_cents: number; payout_status: string | null; duplicate: boolean; offline?: boolean; id?: string; slip?: ReceiptData };

const QUEUE_KEY = "mx-offline-collections";

function loadQueue(): Record<string, unknown>[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]"); } catch { return []; }
}
function saveQueue(q: Record<string, unknown>[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ }
}

export default function WeighIn({ orgId, siteId, materials, scales, orgName, siteName }: {
  orgId: string; siteId: string; materials: PricedMaterial[]; scales: { id: string; name: string }[]; orgName: string; siteName: string;
}) {
  const db = supabaseBrowser();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Collector[]>([]);
  const [collector, setCollector] = useState<Collector | null>(null);
  const [adding, setAdding] = useState(false);
  type OpenPickup = { id: string; material_text: string | null; est_kg: number; location_name: string | null; lat: number | null; lng: number | null; photo_paths: string[]; collected_at: string };
  const [pickups, setPickups] = useState<OpenPickup[]>([]);
  const [attach, setAttach] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [newGender, setNewGender] = useState("undisclosed");
  const [pinLoc, setPinLoc] = useState(false);
  const [material, setMaterial] = useState<string>(materials[0]?.id ?? "");
  const [scaleId, setScaleId] = useState<string>(scales[0]?.id ?? "");
  const [reading, setReading] = useState<Reading | null>(null);
  const [manual, setManual] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [queued, setQueued] = useState(0);
  // Evidence for the receipt: photos of the load on the scale and where the weigh-in happened.
  const [shots, setShots] = useState<{ file: Blob; url: string }[]>([]);
  const [geo, setGeo] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: Math.round(pos.coords.accuracy) }); setLocating(false); },
      () => setLocating(false), { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 });
  }, []);
  useEffect(() => { locate(); }, [locate]);
  async function addShots(list: FileList | null) {
    if (!list) return;
    const out: { file: Blob; url: string }[] = [];
    for (const f of Array.from(list).slice(0, 3 - shots.length)) {
      try {
        const bmp = await createImageBitmap(f);
        const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.8));
        if (blob) out.push({ file: blob, url: URL.createObjectURL(blob) });
      } catch { out.push({ file: f, url: URL.createObjectURL(f) }); }
    }
    setShots((p) => [...p, ...out].slice(0, 3));
  }

  const price = useMemo(() => new Map<string, PricedMaterial>(materials.map((m) => [m.id, m] as const)), [materials]);
  const estimate = lines.reduce((s, l) => s + Math.round(l.weight_kg * (price.get(l.material_id)?.buy_cents_per_kg ?? 0)), 0);

  // ── live scale readings
  useEffect(() => {
    if (!scaleId) return;
    const ch = db
      .channel(`scale-${scaleId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "scale_readings", filter: `scale_id=eq.${scaleId}` },
        (p) => setReading(p.new as Reading))
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [db, scaleId]);

  // ── collector search (by phone or name)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setFound([]); return; }
    const t = setTimeout(async () => {
      const phone = normalisePhone(q);
      let req = db.from("collectors").select("id, full_name, phone").eq("org_id", orgId).eq("active", true).limit(8);
      req = phone ? req.eq("phone", phone) : /^\d+$/.test(q) ? req.like("phone", `%${q}%`) : req.ilike("full_name", `%${q}%`);
      const { data } = await req;
      setFound(data ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [db, orgId, query]);

  // ── offline queue
  const flush = useCallback(async () => {
    const q = loadQueue();
    if (!q.length || !navigator.onLine) { setQueued(q.length); return; }
    const left: Record<string, unknown>[] = [];
    for (const p of q) {
      const { error } = await db.rpc("submit_collection", { p });
      if (error && /fetch|network/i.test(error.message)) left.push(p); // still offline: keep
      else if (error) console.error("dropped offline receipt", p, error.message); // rejected by server rules
    }
    saveQueue(left);
    setQueued(left.length);
    if (left.length < q.length) db.functions.invoke("payouts-dispatch").catch(() => {});
  }, [db]);

  useEffect(() => {
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [flush]);

  async function registerCollector() {
    const phone = normalisePhone(query);
    if (!phone) return setErr("Type the collector's phone number in the search box first.");
    if (newName.trim().length < 3) return setErr("Enter the collector's full name.");
    setErr(null);
    let lat: number | null = null, lng: number | null = null;
    if (pinLoc && "geolocation" in navigator) {
      try {
        const pos = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 8000 }));
        lat = pos.coords.latitude; lng = pos.coords.longitude;
      } catch { /* saved without a location */ }
    }
    const { data, error } = await db.from("collectors")
      .insert({ org_id: orgId, full_name: newName.trim(), phone, gender: newGender, lat, lng })
      .select("id, full_name, phone").single();
    if (error) return setErr(error.code === "23505" ? "That phone number is already registered." : error.message);
    setCollector(data);
    setAdding(false);
    setNewName("");
  }

  function addWeight(w: number, source: string) {
    if (!material) { setErr("Pick a material first."); return false; }
    setErr(null);
    setLines((ls) => [...ls, { key: crypto.randomUUID(), material_id: material, weight_kg: w, source }]);
    return true;
  }

  function addLine(fromScale: boolean) {
    setErr(null);
    if (!material) return setErr("Pick a material.");
    if (fromScale) {
      if (!reading) return setErr("No scale reading yet. Put the load on the scale.");
      if (lines.some((l) => l.reading_id === reading.id)) return setErr("That reading is already on this receipt.");
      setLines([...lines, { key: crypto.randomUUID(), material_id: material, weight_kg: Number(reading.weight_kg), reading_id: reading.id }]);
    } else {
      const w = Number(manual);
      if (!(w > 0)) return setErr("Enter a weight in kg.");
      setLines([...lines, { key: crypto.randomUUID(), material_id: material, weight_kg: w }]);
      setManual("");
    }
  }

  // The collector's own logged pickups (with photo and place) that this weigh-in can carry onto the receipt.
  useEffect(() => {
    setPickups([]); setAttach([]);
    if (!collector) return;
    db.rpc("open_pickups_for", { p_collector: collector.id }).then(({ data }) => {
      const list = (data ?? []) as OpenPickup[];
      setPickups(list); setAttach(list.map((x) => x.id));
    });
  }, [collector?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit() {
    if (!collector || !lines.length) return;
    if (!shots.length && navigator.onLine) { setErr("Add a photo of the load on the scale. It goes on the receipt as evidence."); return; }
    setBusy(true);
    setErr(null);
    const p = {
      id: crypto.randomUUID(),
      site_id: siteId,
      collector_id: collector.id,
      captured_at: new Date().toISOString(),
      lines: lines.map(({ material_id, weight_kg, reading_id }) =>
        reading_id ? { material_id, reading_id } : { material_id, weight_kg }),
    };
    const slip = (no: string, total: number, payout: string | null): ReceiptData => ({
      receipt_no: no, at: p.captured_at, org: orgName, site: siteName, collector: collector.full_name, phone: collector.phone,
      lines: lines.map((l) => { const m = price.get(l.material_id); const u = m?.buy_cents_per_kg ?? 0; return { material: m?.name ?? "Material", weight_kg: l.weight_kg, unit_cents: u, amount_cents: Math.round(l.weight_kg * u), manual: !l.reading_id && l.source !== "usb" }; }),
      total_kg: lines.reduce((a, l) => a + l.weight_kg, 0), total_cents: total, payout,
    });
    const offline = () => {
      saveQueue([...loadQueue(), p]);
      setQueued(loadQueue().length);
      setReceipt({ receipt_no: "saved offline", total_cents: estimate, payout_status: null, duplicate: false, offline: true, slip: slip("Pending sync", estimate, null) });
    };
    if (!navigator.onLine) offline();
    else {
      const { data, error } = await db.rpc("submit_collection", { p });
      if (error && /fetch|network/i.test(error.message)) offline();
      else if (error) { setErr(error.message); setBusy(false); return; }
      else {
        const r = data as Receipt;
        setReceipt({ ...r, id: p.id, slip: slip(r.receipt_no, r.total_cents, r.payout_status) });
        if (attach.length) db.rpc("attach_pickups", { p_collection: p.id, p_ids: attach }).then(() => {}, () => {});
        // Photos and location go on the receipt as its audit trail.
        const paths: string[] = [];
        for (const [i, sh] of shots.entries()) {
          const path = `${orgId}/${p.id}/${i + 1}.jpg`;
          const { error: upErr } = await db.storage.from("weighin-photos").upload(path, sh.file, { contentType: "image/jpeg", upsert: false });
          if (!upErr) paths.push(path);
        }
        await db.rpc("attach_weighin_evidence", { p_collection: p.id, p_photo_paths: paths, p_lat: geo?.lat ?? null, p_lng: geo?.lng ?? null, p_accuracy_m: geo?.acc ?? null });
        db.functions.invoke("payouts-dispatch").catch(() => {});
      }
    }
    setLines([]);
    setReading(null);
    setShots([]);
    setBusy(false);
  }

  function next() {
    setReceipt(null);
    setCollector(null);
    setQuery("");
  }

  if (receipt) {
    return (
      <div className="wi-done" role="status">
        <div className="wi-done-head">
          <span className="wi-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
          <div>
            <h2>{kes(receipt.total_cents)} to {collector?.full_name}</h2>
            <p className="muted">{receipt.offline ? "No connection. It will sync and pay automatically when the network is back."
              : receipt.payout_status === "queued" ? "Mobile money payment is on the way. The collector gets a receipt in the app."
              : receipt.payout_status === "pending_approval" ? "Above the auto-pay limit: finance approves it before it is paid."
              : "Recorded."}</p>
          </div>
        </div>
        <div className="wi-done-body">
          {receipt.slip && <ReceiptSlip r={receipt.slip} printing />}
          <div className="wi-done-side">
            {receipt.slip && <ShareReceipt r={receipt.slip} />}
            <button className="big" onClick={next} autoFocus>Next collector</button>
            {receipt.id && !receipt.offline && <a className="btn secondary" href={`/yard/receipts/${receipt.id}`}>Open in Receipts</a>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {queued > 0 && <div className="banner">{queued} receipt(s) saved offline. They will sync when you are back online.</div>}
      <div className="yard">
        <section className="card">
          <div className="step">
          <h2 className="step-title"><span className="n">1</span>Collector</h2>
          {collector ? (
            <div className="row">
              <div><b>{collector.full_name}</b><div className="muted">{collector.phone}</div></div>
              <span className="spacer" />
              <button className="secondary" onClick={() => setCollector(null)}>Change</button>
            </div>
          ) : null}
          {collector && pickups.length > 0 && (
            <div className="wi-pk">
              <p><b>Pickups {collector.full_name.split(" ")[0]} logged</b> <span className="muted">Ticked ones go on this receipt with their photos and places.</span></p>
              {pickups.map((x) => (
                <label key={x.id} className="wi-pk-row">
                  <input type="checkbox" checked={attach.includes(x.id)} onChange={(e) => setAttach((a) => e.target.checked ? [...a, x.id] : a.filter((y) => y !== x.id))} />
                  <span><b>{x.material_text ?? "Material"} · about {kg(x.est_kg)}</b>
                    <span className="muted">{[x.location_name, x.lat != null ? "location on record" : "no location", x.photo_paths.length ? `${x.photo_paths.length} photo${x.photo_paths.length > 1 ? "s" : ""}` : null, new Date(x.collected_at).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ")}</span></span>
                </label>
              ))}
            </div>
          )}
          {!collector && (
            <>
              <input style={{ width: "100%" }} placeholder="Phone number or name" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
              {found.map((c) => (
                <div key={c.id} className="row" style={{ padding: ".5rem 0", borderBottom: "1px solid var(--line)" }}>
                  <div><b>{c.full_name}</b> <span className="muted">{c.phone}</span></div>
                  <span className="spacer" />
                  <button onClick={() => setCollector(c)}>Select</button>
                </div>
              ))}
              {query.length >= 3 && !found.length && !adding && (
                <p>No match. <button className="secondary" onClick={() => setAdding(true)}>Register new collector</button></p>
              )}
              {adding && (
                <div className="yard" style={{ marginTop: ".75rem" }}>
                  <label>Full name<input value={newName} onChange={(e) => setNewName(e.target.value)} /></label>
                  <label>Gender
                    <select value={newGender} onChange={(e) => setNewGender(e.target.value)}>
                      <option value="female">Female</option><option value="male">Male</option>
                      <option value="other">Other</option><option value="undisclosed">Prefer not to say</option>
                    </select>
                  </label>
                  <p className="muted">Phone: {normalisePhone(query) ?? "type a valid phone number above"}</p>
                  <label className="check"><input type="checkbox" checked={pinLoc} onChange={(e) => setPinLoc(e.target.checked)} /> The collector agrees to be shown on the network map (uses this phone&apos;s location, no name shown)</label>
                  <button onClick={registerCollector}>Save collector</button>
                </div>
              )}
            </>
          )}

          </div>
          <div className="step">
          <h2 className="step-title"><span className="n">2</span>Material</h2>
          <div className="wi-mats" role="radiogroup" aria-label="Material">
            {materials.map((m) => (
              <button key={m.id} type="button" role="radio" aria-checked={m.id === material} className={m.id === material ? "on" : ""} onClick={() => setMaterial(m.id)}>
                <span className="wi-dot" aria-hidden="true" />
                <span className="wi-name">{m.name}</span>
                <span className="wi-price">{kesPerKg(m.buy_cents_per_kg)}</span>
              </button>
            ))}
          </div>
          {!materials.length && <p className="muted">No buying prices yet. An admin sets them under Prices.</p>}
          </div>
        </section>

        <section className="card">
          <h2 className="step-title"><span className="n">3</span>Weight</h2>
          {scales.length > 0 && (
            <div className="scale">
              <div className="scale-top">
                <span className={reading ? "live" : "live waiting"}>
                  {reading ? `Reading at ${new Date(reading.read_at).toLocaleTimeString("en-KE")}` : "Waiting for the scale"}
                </span>
                {scales.length > 1 ? (
                  <select aria-label="Scale" value={scaleId} onChange={(e) => setScaleId(e.target.value)}>
                    {scales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                ) : <span>{scales[0].name}</span>}
              </div>
              <div key={reading?.id ?? "idle"} className={reading ? "readout fresh" : "readout idle"} aria-live="polite">
                {reading ? Number(reading.weight_kg).toFixed(1) : "0.0"}<span className="unit">kg</span>
              </div>
              <button onClick={() => addLine(true)} disabled={!reading}>Add scale weight</button>
            </div>
          )}
          <UsbScale ready={!!material} onWeight={(w) => addWeight(w, "usb")} unitCents={price.get(material)?.buy_cents_per_kg ?? 0} />
          <form className="wi-manual" onSubmit={(e) => { e.preventDefault(); addLine(false); }}>
            <label>{scales.length ? "Or type the weight" : "Type the weight"}
              <span className="wi-kg"><input inputMode="decimal" placeholder="0.0" value={manual} onChange={(e) => setManual(e.target.value)} /><span>kg</span></span>
            </label>
            <div className="wi-calc" aria-live="polite">
              {Number(manual) > 0 && material
                ? <>{Number(manual).toLocaleString("en-KE")} kg × {kesPerKg(price.get(material)?.buy_cents_per_kg ?? 0)} = <b>{kes(Math.round(Number(manual) * (price.get(material)?.buy_cents_per_kg ?? 0)))}</b></>
                : <span className="muted">{material ? `${price.get(material)?.name} pays ${kesPerKg(price.get(material)?.buy_cents_per_kg ?? 0)}` : "Pick a material"}</span>}
            </div>
            <button className="secondary">Add weight</button>
          </form>

          <h2>This receipt</h2>
          <div className="scroll">
          <table>
            <tbody>
              {lines.map((l) => {
                const m = price.get(l.material_id);
                return (
                  <tr key={l.key}>
                    <td>{m?.name} {l.source === "usb" ? <span className="pill good">scale</span> : !l.reading_id && <span className="pill warn">typed</span>}<div className="cell-sub">{kesPerKg(m?.buy_cents_per_kg ?? 0)}</div></td>
                    <td className="num">{kg(l.weight_kg)}</td>
                    <td className="num">{kes(Math.round(l.weight_kg * (m?.buy_cents_per_kg ?? 0)))}</td>
                    <td><button className="danger" aria-label={`Remove ${m?.name}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>Remove</button></td>
                  </tr>
                );
              })}
              {!lines.length && <tr><td colSpan={4} className="empty">Add a weight to start the receipt.</td></tr>}
              <tr className="receipt-total"><th>Total to pay</th><th className="num">{kg(lines.reduce((s, l) => s + l.weight_kg, 0))}</th><th className="num">{kes(estimate)}</th><th /></tr>
            </tbody>
          </table>
          </div>
          <div className="wi-evidence">
            <b>Evidence for this receipt</b>
            <div className="lpk-photos">
              {shots.map((ph, i) => (
                <span key={ph.url} className="lpk-ph">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.url} alt={`Load photo ${i + 1}`} />
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setShots((p) => p.filter((_, j) => j !== i))}>×</button>
                </span>
              ))}
              {shots.length < 3 && (
                <label className="lpk-add">
                  <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => { addShots(e.target.files); e.target.value = ""; }} />
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
                  <span>{shots.length ? "Add another" : "Photo of the load"}</span>
                </label>
              )}
            </div>
            <p className={`lpk-geo${geo ? " on" : ""}`} role="status">
              {geo ? `Location added (within about ${geo.acc} m)` : locating ? "Finding the location…" : "No location yet. The yard's address is used."}
              {!geo && !locating && <button type="button" className="linklike" onClick={locate}>Try again</button>}
            </p>
          </div>
          {err && <div className="msg err" role="alert">{err}</div>}
          <button className="big" style={{ marginTop: "1rem" }} disabled={!collector || !lines.length || busy} onClick={submit}>
            {busy ? "Posting…" : `Post receipt and pay ${kes(estimate)}`}
          </button>
        </section>
      </div>
    </>
  );
}
