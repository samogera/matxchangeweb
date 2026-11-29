import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import { docState, per100, type Fuel } from "@/lib/fleet";
import Greeting from "@/components/Greeting";
import Truck from "@/components/Truck";
import TripProgress from "@/components/TripProgress";
import Status from "@/components/Status";
import FuelGauge from "@/components/FuelGauge";
import ActionForm from "@/components/ActionForm";
import DriverConsole from "./DriverConsole";
import { logFuel, sendReport } from "./actions";

export const metadata = { title: "My vehicle" };

const ISSUE: [string, string][] = [["mechanical", "Engine or mechanical"], ["tyres", "Tyres"], ["breakdown", "Broken down on the road"], ["accident", "Accident"], ["fuel", "Fuel or fuel card"], ["insurance", "Insurance problem"], ["other", "Something else"]];
const DOC: Record<string, string> = { insurance: "Insurance", inspection: "Inspection (NTSA)", county_license: "County licence", nema_license: "NEMA licence", driver_licence: "My driving licence", psv_badge: "My PSV badge" };
const STATE: Record<string, string> = { open: "Sent", seen: "Seen by manager", accepted: "Accepted", rejected: "Needs another look", resolved: "Sorted" };

type Veh = { id: string; org_id: string; reg_no: string; kind: string; make: string | null; model: string | null; year: number | null; capacity_kg: number; odometer_km: number | null;
  insurance_expiry: string | null; inspection_expiry: string | null; fuel_level_pct: number | null; fuel_tank_l: number | null; fuel_level_at: string | null; use_type: string };

export default async function Drive() {
  const me = await requirePortal("/drive");
  const db = await supabaseServer();
  const [{ data: v }, { data: drv }, { data: reports }] = await Promise.all([
    db.from("vehicles").select("id, org_id, reg_no, kind, make, model, year, capacity_kg, odometer_km, insurance_expiry, inspection_expiry, fuel_level_pct, fuel_tank_l, fuel_level_at, use_type").eq("driver_user_id", me.id).eq("active", true).limit(1).maybeSingle(),
    db.from("drivers").select("licence_no, licence_classes, licence_expiry, psv_badge_expiry").eq("user_id", me.id).limit(1).maybeSingle(),
    db.from("driver_reports").select("id, type, kind, urgency, description, expires_on, status, manager_note, created_at").eq("driver_user_id", me.id).order("created_at", { ascending: false }).limit(8),
  ]);
  const vehicle = v as Veh | null;
  const [{ data: trips }, { data: docs }, { data: fuelRows }] = vehicle
    ? await Promise.all([
        db.from("trips").select("id, code, status, origin_name, destination_name, load_kg, material_summary, planned_at, delivered_at").eq("vehicle_id", vehicle.id).order("planned_at", { ascending: false }).limit(15),
        db.from("vehicle_documents").select("kind, expires_on").eq("vehicle_id", vehicle.id).in("kind", ["county_license", "nema_license"]),
        db.from("fuel_logs").select("vehicle_id, litres, cost_cents, odometer_km, filled_at").eq("vehicle_id", vehicle.id).order("filled_at", { ascending: false }).limit(30),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const list = (trips ?? []) as { id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; material_summary: string | null; planned_at: string; delivered_at: string | null }[];
  const current = list.find((t) => ["planned", "loading", "in_transit", "arrived"].includes(t.status));
  const done = list.filter((t) => t.status === "delivered");
  const latest = (k: string) => ((docs ?? []) as { kind: string; expires_on: string | null }[]).filter((d) => d.kind === k).map((d) => d.expires_on).filter(Boolean).sort().pop() ?? null;
  const papers: [string, string | null, boolean][] = vehicle ? [
    ["insurance", vehicle.insurance_expiry, true], ["inspection", vehicle.inspection_expiry, true],
    ["county_license", latest("county_license"), false], ["nema_license", latest("nema_license"), false],
  ] : [];
  papers.push(["driver_licence", drv?.licence_expiry ?? null, true], ["psv_badge", drv?.psv_badge_expiry ?? null, false]);
  const shown = papers.filter(([, d, always]) => always || d);
  const warn = shown.filter(([, d]) => ["bad", "soon"].includes(docState(d).k));
  const fuel = (fuelRows ?? []) as Fuel[];
  const usage = per100(fuel);
  const litresNow = vehicle?.fuel_level_pct != null && vehicle.fuel_tank_l ? Math.round((Number(vehicle.fuel_level_pct) / 100) * Number(vehicle.fuel_tank_l)) : null;

  return (
    <>
      <Greeting name={me.full_name} description={vehicle ? `You're driving ${vehicle.reg_no}.` : "No vehicle is assigned to you yet. Ask your fleet manager."} />

      {warn.length > 0 && (
        <div className="dv-warn" role="alert">
          <b>{warn.some(([, d]) => docState(d).k === "bad") ? "Don't drive with expired papers." : "Papers expiring soon."}</b>
          <span>{warn.map(([k, d]) => `${DOC[k]}: ${docState(d).label.toLowerCase()}`).join(" · ")}. Renew it, then send the new one below so your manager can update it.</span>
        </div>
      )}

      <div className="dv-grid">
        <section className="card dv-veh">
          {vehicle ? (
            <>
              <div className="dv-veh-head"><div><h2>{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "My vehicle"}</h2><span className="cell-sub">{vehicle.reg_no}{vehicle.year ? ` · ${vehicle.year}` : ""}</span></div></div>
              <div className="dv-veh-img"><Truck pct={current ? (100 * Number(current.load_kg)) / Number(vehicle.capacity_kg) : 0} kind={vehicle.kind} bare /></div>
              <dl className="dv-facts">
                <div><dt>Odometer</dt><dd>{vehicle.odometer_km != null ? `${Math.round(Number(vehicle.odometer_km)).toLocaleString("en-KE")} km` : "—"}</dd></div>
                <div><dt>{vehicle.use_type === "company" ? "Used for" : "Carries up to"}</dt><dd>{vehicle.use_type === "company" ? "Company use" : kg(vehicle.capacity_kg)}</dd></div>
                <div><dt>Fuel use</dt><dd>{usage != null ? `${usage.toFixed(1)} L/100 km` : "—"}</dd></div>
              </dl>
            </>
          ) : <p className="muted">When your manager assigns you a vehicle, it shows here with its fuel and papers.</p>}
        </section>

        <section className="card dv-fuel">
          <h2>Fuel</h2>
          <FuelGauge pct={vehicle?.fuel_level_pct != null ? Number(vehicle.fuel_level_pct) : null}
            caption={vehicle?.fuel_level_pct != null ? `${litresNow != null ? `About ${litresNow} of ${Math.round(Number(vehicle!.fuel_tank_l))} L · ` : ""}${when(vehicle!.fuel_level_at)}` : "Log a fill-up to set the gauge"} />
          {vehicle && <a className="btn secondary sm" href="#fuel">Log a fill-up</a>}
        </section>

        <section className="card dv-docs">
          <h2>Papers</h2>
          <ul>
            {shown.map(([k, d]) => (
              <li key={k}><span>{DOC[k]}</span><span className={`doc ${docState(d).k}`}>{docState(d).k === "ok" ? "Valid" : docState(d).label}</span></li>
            ))}
          </ul>
          <a className="btn secondary sm" href="#renew">Send a renewed document</a>
        </section>
      </div>

      {vehicle && vehicle.use_type === "company" && <p className="muted">{vehicle.reg_no} is a company vehicle, so there are no load trips. Log fuel, report problems and keep the papers current below.</p>}
      {vehicle && vehicle.use_type !== "company" && (
        <div className="split">
          <section className="card">
            {current ? (
              <>
                <div className="row"><h2 style={{ margin: 0 }}>{current.code}</h2><span className="spacer" /><Status s={current.status} /></div>
                <p className="muted" style={{ margin: ".3rem 0 0" }}>{current.material_summary ?? "Load"} · {kg(current.load_kg)}</p>
                <div style={{ margin: "1rem 0" }}><Truck pct={(100 * Number(current.load_kg)) / Number(vehicle.capacity_kg)} kind={vehicle.kind} /></div>
                <TripProgress status={current.status} from={current.origin_name} to={current.destination_name} />
              </>
            ) : (
              <>
                <h2 style={{ marginTop: 0 }}>No trip right now</h2>
                <p className="muted">When a trip is planned for {vehicle.reg_no}, it appears here.</p>
              </>
            )}
            <DriverConsole tripId={current?.id ?? null} status={current?.status ?? null} />
          </section>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Delivered</h2>
            <ol className="timeline">
              {done.map((t) => (
                <li key={t.id}><span className="t">{t.code} to {t.destination_name}</span><time>{kg(t.load_kg)} · {when(t.delivered_at)}</time></li>
              ))}
              {!done.length && <li><span className="muted">Your delivered trips will show here.</span></li>}
            </ol>
          </section>
        </div>
      )}

      <div className="dv-grid">
        <section className="card" id="issue">
          <h2 style={{ marginTop: 0 }}>Tell your manager</h2>
          <p className="muted" style={{ marginTop: 0 }}>A problem with the vehicle, a breakdown, an accident or anything on the road.</p>
          <ActionForm action={sendReport} submit="Send to manager" className="grid-form one">
            <input type="hidden" name="type" value="issue" />
            {vehicle && <input type="hidden" name="vehicle_id" value={vehicle.id} />}
            <label>What kind of problem<select name="kind" defaultValue="mechanical">{ISSUE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>How urgent<select name="urgency" defaultValue="normal"><option value="urgent">Urgent, I can't continue</option><option value="normal">Soon</option><option value="low">When there's time</option></select></label>
            <label>What happened<textarea name="description" rows={3} placeholder="e.g. Brakes squeal when loaded, near Thika Road mall" required /></label>
            <label>Photo <span className="opt">optional</span><input type="file" name="file" accept="image/*,application/pdf" capture="environment" /></label>
          </ActionForm>
        </section>

        <section className="card" id="fuel">
          <h2 style={{ marginTop: 0 }}>Log a fill-up</h2>
          {vehicle ? (
            <ActionForm action={logFuel} submit="Save fill-up" className="grid-form one">
              <label>Litres<input name="litres" inputMode="decimal" placeholder="60" required /></label>
              <label>Amount paid (KES)<input name="cost" inputMode="decimal" placeholder="10,500" /></label>
              <label>Odometer (km)<input name="odometer" inputMode="numeric" placeholder={vehicle.odometer_km != null ? String(Math.round(Number(vehicle.odometer_km))) : ""} /></label>
              <label>Station<input name="station" placeholder="e.g. Rubis Kasarani" /></label>
              <label>Gauge after filling<select name="level" defaultValue="100"><option value="100">Full</option><option value="75">Three quarters</option><option value="50">Half</option><option value="25">Quarter</option><option value="">Don't know</option></select></label>
            </ActionForm>
          ) : <p className="muted">You need a vehicle assigned first.</p>}
        </section>

        <section className="card" id="renew">
          <h2 style={{ marginTop: 0 }}>Send a renewed document</h2>
          <p className="muted" style={{ marginTop: 0 }}>Your manager checks it, then the records update.</p>
          <ActionForm action={sendReport} submit="Send for approval" className="grid-form one">
            <input type="hidden" name="type" value="renewal" />
            {vehicle && <input type="hidden" name="vehicle_id" value={vehicle.id} />}
            <label>Document<select name="kind" defaultValue="driver_licence">{Object.entries(DOC).filter(([k]) => vehicle || k === "driver_licence" || k === "psv_badge").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>Number <span className="opt">optional</span><input name="number" /></label>
            <label>New expiry date<input type="date" name="expires_on" required /></label>
            <label>Photo or scan<input type="file" name="file" accept="image/*,application/pdf" capture="environment" required /></label>
          </ActionForm>
        </section>
      </div>

      {(reports ?? []).length > 0 && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>What you've sent</h2>
          <ul className="dv-sent">
            {(reports ?? []).map((r: { id: string; type: string; kind: string; urgency: string; description: string | null; expires_on: string | null; status: string; manager_note: string | null; created_at: string }) => (
              <li key={r.id}>
                <div>
                  <b>{r.type === "renewal" ? `Renewed ${DOC[r.kind]?.replace(/^My /, "").toLowerCase() ?? r.kind}` : ISSUE.find(([k]) => k === r.kind)?.[1] ?? r.kind}</b>
                  <span className="cell-sub">{r.description ?? (r.expires_on ? `Valid to ${new Date(r.expires_on).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}` : "")} · {when(r.created_at)}</span>
                  {r.manager_note && <span className="dv-note">Manager: {r.manager_note}</span>}
                </div>
                <span className={`dv-st ${r.status}`}>{STATE[r.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
