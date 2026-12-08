"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { COUNTIES_AZ } from "@/lib/counties";

const KINDS: [string, string, string][] = [
  ["illegal_dumping", "Illegal dumping", "Waste left where it shouldn't be"],
  ["collection_request", "Request a pickup", "Sorted material ready to collect"],
  ["overflowing_point", "Overflowing point", "A full skip or collection point"],
  ["contamination", "Contamination", "Mixed or dirty recyclables"],
  ["spill", "Spill or leak", "Oil, chemicals or liquids"],
  ["other", "Something else", "Tell us in your own words"],
];
const TYPES = ["Plastics", "Paper & cardboard", "Metals", "Glass", "E-waste", "Organics", "Textiles", "Rubble", "Mixed"];
const AMOUNTS = ["A few bags", "A handcart", "A pickup load", "A truckload", "More than a truck"];
const URGENCY: [string, string][] = [["low", "Can wait"], ["normal", "This week"], ["high", "Urgent"]];
const COUNTIES = COUNTIES_AZ;

type S = { kind: string; types: string[]; amount: string; urgency: string; county: string; place: string; lat: number | null; lng: number | null; note: string };

export default function ReportWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [s, set] = useState<S>({ kind: "", types: [], amount: "", urgency: "normal", county: "Nairobi", place: "", lat: null, lng: null, note: "" });
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const total = 5;
  const up = (p: Partial<S>) => set((x) => ({ ...x, ...p }));
  const can = [!!s.kind, s.types.length > 0, !!s.amount, true, true][step];

  function locate() {
    setErr(null);
    if (!("geolocation" in navigator)) return setErr("This device can't share its location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { up({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); },
      () => { setErr("Couldn't get your location. You can type the place instead."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function submit() {
    setBusy(true);
    setErr(null);
    const { data, error } = await supabaseBrowser().rpc("file_report", {
      p: { kind: s.kind, waste_types: s.types, quantity_band: s.amount, urgency: s.urgency, county: s.county,
           location_name: s.place || null, lat: s.lat, lng: s.lng, description: s.note || null },
    });
    setBusy(false);
    if (error) return setErr(error.message);
    router.push(`/reports/${data}`);
  }

  const kindLabel = KINDS.find((k) => k[0] === s.kind)?.[1];

  return (
    <div className="wizard">
      <div className="stepno">Step {step + 1}/{total}</div>
      <div className="bar"><span style={{ width: `${((step + 1) / total) * 100}%` }} /></div>

      {step === 0 && (
        <>
          <h2>What do you want to report?</h2>
          <p className="lead">Pick the one that fits best.</p>
          <div className="choice cards">
            {KINDS.map(([k, label, hint]) => (
              <button key={k} type="button" aria-pressed={s.kind === k} onClick={() => up({ kind: k })}>{label}<small>{hint}</small></button>
            ))}
          </div>
        </>
      )}
      {step === 1 && (
        <>
          <h2>What kind of waste is it?</h2>
          <p className="lead">Choose all that apply.</p>
          <div className="choice">
            {TYPES.map((t) => {
              const on = s.types.includes(t);
              return <button key={t} type="button" aria-pressed={on} onClick={() => up({ types: on ? s.types.filter((x) => x !== t) : [...s.types, t] })}>{t}</button>;
            })}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <h2>How much is there?</h2>
          <p className="lead">A rough guess is fine.</p>
          <div className="q">Amount</div>
          <div className="choice">{AMOUNTS.map((a) => <button key={a} type="button" aria-pressed={s.amount === a} onClick={() => up({ amount: a })}>{a}</button>)}</div>
          <div className="q">How soon should it be dealt with?</div>
          <div className="choice">{URGENCY.map(([k, l]) => <button key={k} type="button" aria-pressed={s.urgency === k} onClick={() => up({ urgency: k })}>{l}</button>)}</div>
        </>
      )}
      {step === 3 && (
        <>
          <h2>Where is it?</h2>
          <p className="lead">Your location helps the team find it fast.</p>
          <button type="button" className={s.lat != null ? "secondary" : undefined} onClick={locate} disabled={locating}>
            {locating ? "Finding you…" : s.lat != null ? `Location captured (${s.lat.toFixed(4)}, ${s.lng?.toFixed(4)})` : "Use my current location"}
          </button>
          <div className="q">County</div>
          <select aria-label="County" style={{ width: "100%" }} value={s.county} onChange={(e) => up({ county: e.target.value })}>
            {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: ".9em" }}>We send your report to whoever handles waste in this county.</p>
          <div className="q">Place name (optional)</div>
          <input style={{ width: "100%" }} value={s.place} onChange={(e) => up({ place: e.target.value })} placeholder="e.g. Behind Dandora stage, near the market" />
        </>
      )}
      {step === 4 && (
        <>
          <h2>Check and send</h2>
          <p className="lead">Regulators and the MatXchange team will see this report and follow it up.</p>
          <dl className="summary">
            <dt>Report</dt><dd>{kindLabel}</dd>
            <dt>Waste</dt><dd>{s.types.join(", ")}</dd>
            <dt>Amount</dt><dd>{s.amount}, {URGENCY.find((u) => u[0] === s.urgency)?.[1].toLowerCase()}</dd>
            <dt>Where</dt><dd>{[s.place, s.county].filter(Boolean).join(", ")}{s.lat != null ? " · GPS attached" : ""}</dd>
          </dl>
          <div className="q">Anything else? (optional)</div>
          <textarea style={{ width: "100%" }} rows={3} value={s.note} onChange={(e) => up({ note: e.target.value })} />
        </>
      )}

      {err && <div className="msg err" role="alert">{err}</div>}
      <div className="nav">
        {step > 0 && <button type="button" className="secondary" onClick={() => setStep(step - 1)}>Back</button>}
        {step < total - 1
          ? <button type="button" className="accent" disabled={!can} onClick={() => setStep(step + 1)}>Next</button>
          : <button type="button" className="accent" disabled={busy} onClick={submit}>{busy ? "Sending…" : "Send report"}</button>}
      </div>
    </div>
  );
}
