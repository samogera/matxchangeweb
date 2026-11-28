"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { kes, kesPerKg, kg, normalisePhone } from "@/lib/format";
import type { PricedMaterial } from "@/lib/data";

type Collector = { id: string; full_name: string; phone: string };
type Line = { key: string; material_id: string; weight_kg: number; reading_id?: string };
type Reading = { id: string; weight_kg: number; read_at: string };
type Receipt = { receipt_no: string; total_cents: number; payout_status: string | null; duplicate: boolean; offline?: boolean };

const QUEUE_KEY = "mx-offline-collections";

function loadQueue(): Record<string, unknown>[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]"); } catch { return []; }
}
function saveQueue(q: Record<string, unknown>[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* storage full or blocked */ }
}

export default function WeighIn({ orgId, siteId, materials, scales }: {
  orgId: string; siteId: string; materials: PricedMaterial[]; scales: { id: string; name: string }[];
}) {
  const db = supabaseBrowser();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Collector[]>([]);
  const [collector, setCollector] = useState<Collector | null>(null);
  const [adding, setAdding] = useState(false);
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

  async function submit() {
    if (!collector || !lines.length) return;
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
    const offline = () => {
      saveQueue([...loadQueue(), p]);
      setQueued(loadQueue().length);
      setReceipt({ receipt_no: "saved offline", total_cents: estimate, payout_status: null, duplicate: false, offline: true });
    };
    if (!navigator.onLine) offline();
    else {
      const { data, error } = await db.rpc("submit_collection", { p });
      if (error && /fetch|network/i.test(error.message)) offline();
      else if (error) { setErr(error.message); setBusy(false); return; }
      else {
        setReceipt(data as Receipt);
        db.functions.invoke("payouts-dispatch").catch(() => {});
      }
    }
    setLines([]);
    setReading(null);
    setBusy(false);
  }

  function next() {
    setReceipt(null);
    setCollector(null);
    setQuery("");
  }

  if (receipt) {
    return (
      <div className="card done" role="status">
        <div className="muted">{collector?.full_name}</div>
        <div className="amount">{kes(receipt.total_cents)}</div>
        <p style={{ margin: "0 auto .5rem" }}>Receipt <b>{receipt.receipt_no}</b></p>
        <p className="muted" style={{ margin: "0 auto 1.5rem" }}>
          {receipt.offline ? "No connection. It will sync and pay automatically when the network is back."
            : receipt.payout_status === "queued" ? "M-Pesa payment is on the way. An SMS receipt has been sent."
            : receipt.payout_status === "pending_approval" ? "Above the auto-pay limit: finance must approve before it is paid."
            : "Recorded."}
        </p>
        <button className="big" onClick={next} autoFocus style={{ maxWidth: 360 }}>Next collector</button>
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
          ) : (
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
          <div className="chips">
            {materials.map((m) => (
              <button key={m.id} className={m.id === material ? "on" : ""} aria-pressed={m.id === material} onClick={() => setMaterial(m.id)}>
                {m.name}
                <small>{kesPerKg(m.buy_cents_per_kg)}</small>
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
          <form className="inline" onSubmit={(e) => { e.preventDefault(); addLine(false); }}>
            <label>{scales.length ? "Or type the weight (marked manual)" : "Weight"}
              <input inputMode="decimal" placeholder="kg" value={manual} onChange={(e) => setManual(e.target.value)} style={{ width: 140 }} />
            </label>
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
                    <td>{m?.name} {!l.reading_id && <span className="pill warn">manual</span>}</td>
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
          {err && <div className="msg err" role="alert">{err}</div>}
          <button className="big" style={{ marginTop: "1rem" }} disabled={!collector || !lines.length || busy} onClick={submit}>
            {busy ? "Posting…" : `Post receipt and pay ${kes(estimate)}`}
          </button>
        </section>
      </div>
    </>
  );
}
