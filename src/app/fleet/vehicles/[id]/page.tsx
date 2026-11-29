import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import Truck from "@/components/Truck";
import Plate from "@/components/Plate";
import Kpi from "@/components/Kpi";
import ActionForm from "@/components/ActionForm";
import BarChart from "@/components/BarChart";
import type { ActionState } from "@/lib/actions";
import { docState, per100, type Fuel } from "@/lib/fleet";

export const metadata = { title: "Vehicle" };

async function saveRecords(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const make = String(f.get("make") ?? "").trim(), model = String(f.get("model") ?? "").trim();
  const { error } = await db.from("vehicles").update({
    make: make || null, model: model || null, make_model: [make, model].filter(Boolean).join(" ") || null,
    year: f.get("year") ? Number(f.get("year")) : null, color: f.get("color") || null,
    capacity_kg: Number(f.get("capacity_kg")), fuel_type: f.get("fuel_type"),
    insurer: f.get("insurer") || null, insurance_policy: f.get("insurance_policy") || null,
    insurance_expiry: f.get("insurance_expiry") || null, inspection_expiry: f.get("inspection_expiry") || null,
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath(`/fleet/vehicles/${f.get("id")}`);
  return { ok: "Records saved" };
}

async function logFuel(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const litres = Number(f.get("litres")), cost = Number(f.get("cost"));
  if (!(litres > 0)) return { error: "Enter the litres filled." };
  const { error } = await db.from("fuel_logs").insert({
    org_id: f.get("org_id"), vehicle_id: f.get("id"), litres, cost_cents: Math.round(cost * 100),
    odometer_km: f.get("odometer") ? Number(f.get("odometer")) : null, station: f.get("station") || null,
    receipt_ref: f.get("receipt") || null, filled_at: f.get("filled_at") ? new Date(String(f.get("filled_at"))).toISOString() : new Date().toISOString(),
  });
  if (error) return { error: error.message };
  revalidatePath(`/fleet/vehicles/${f.get("id")}`);
  return { ok: "Fill-up logged" };
}

type V = {
  id: string; org_id: string; reg_no: string; kind: string; make: string | null; model: string | null; make_model: string | null; year: number | null; color: string | null;
  capacity_kg: number; fuel_type: string; insurer: string | null; insurance_policy: string | null; insurance_expiry: string | null; inspection_expiry: string | null;
  odometer_km: number | null; status: string; driver_name: string | null; driver_phone: string | null; last_ping_at: string | null; last_speed_kmh: number | null;
};

export default async function Vehicle({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePortal("/fleet");
  const { id } = await params;
  const db = await supabaseServer();
  const [{ data: v }, { data: logs }, { data: trips }] = await Promise.all([
    db.from("vehicles").select("*").eq("id", id).maybeSingle(),
    db.from("fuel_logs").select("id, litres, cost_cents, odometer_km, station, receipt_ref, filled_at, vehicle_id").eq("vehicle_id", id).order("filled_at", { ascending: false }).limit(200),
    db.from("trips").select("id, code, status, origin_name, destination_name, load_kg, planned_at, delivered_at").eq("vehicle_id", id).order("planned_at", { ascending: false }).limit(12),
  ]);
  if (!v) notFound();
  const x = v as V;
  const fl = (logs ?? []) as (Fuel & { id: string; station: string | null; receipt_ref: string | null })[];
  const d30 = fl.filter((l) => Date.parse(l.filled_at) > Date.now() - 30 * 864e5);
  const litres30 = d30.reduce((a, l) => a + Number(l.litres), 0), cost30 = d30.reduce((a, l) => a + Number(l.cost_cents), 0);
  const eff = per100(fl);
  const ts = (trips ?? []) as { id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; planned_at: string; delivered_at: string | null }[];
  const delivered = ts.filter((t) => t.status === "delivered").reduce((a, t) => a + Number(t.load_kg), 0);
  // Weekly fuel spend, last 12 weeks
  const weeks = Array.from({ length: 12 }, (_, i) => new Date(Date.now() - (11 - i) * 7 * 864e5).toISOString().slice(0, 10));
  const spend = weeks.map((w, i) => ({ x: w, y: fl.filter((l) => { const t = Date.parse(l.filled_at); return t > Date.parse(w) - 7 * 864e5 && t <= Date.parse(w) + (i === 11 ? 864e5 : 0); }).reduce((a, l) => a + Number(l.cost_cents) / 100, 0) }));
  const ins = docState(x.insurance_expiry), insp = docState(x.inspection_expiry);
  const canEdit = ["org_admin", "fleet_manager"].includes(me.role);
  const ksh = (c: number) => `KES ${Math.round(c / 100).toLocaleString("en-KE")}`;

  return (
    <>
      <div className="crumbs"><Link href="/fleet">Fleet</Link><span>›</span><span>{x.reg_no}</span></div>
      <header className="veh-head">
        <div>
          <Plate reg={x.reg_no} size="lg" />
          <h1>{[x.make, x.model].filter(Boolean).join(" ") || x.make_model || x.kind}{x.year ? <span className="muted"> · {x.year}</span> : null}</h1>
          <p className="muted">{x.color ? `${x.color} ` : ""}{x.kind} · {kg(x.capacity_kg)} payload · {x.fuel_type} · driver {x.driver_name ?? "not assigned"}</p>
        </div>
        <div className="veh-pic"><Truck pct={0} kind={x.kind} label={x.reg_no} bare /></div>
      </header>

      <div className="grid">
        <Kpi label="Insurance" value={<span className={`doc ${ins.k}`}>{ins.k === "ok" ? "Valid" : ins.k === "soon" ? "Due soon" : ins.k === "bad" ? "Expired" : "—"}</span>} hint={`${x.insurer ?? "Insurer not set"} · ${ins.label}`} />
        <Kpi label="Inspection" value={<span className={`doc ${insp.k}`}>{insp.k === "ok" ? "Valid" : insp.k === "soon" ? "Due soon" : insp.k === "bad" ? "Expired" : "—"}</span>} hint={insp.label} />
        <Kpi label="Fuel, 30 days" value={`${Math.round(litres30)} L`} hint={`${ksh(cost30)} across ${d30.length} fill-ups`} />
        <Kpi label="Consumption" value={eff != null ? `${eff.toFixed(1)} L/100km` : "—"} hint={x.odometer_km != null ? `odometer ${Math.round(Number(x.odometer_km)).toLocaleString("en-KE")} km` : "log odometer readings to measure"} />
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Fuel spend per week</h2><span className="spacer" /><span className="muted">KES, last 12 weeks</span></div>
          <BarChart data={spend} format={(n) => `KES ${Math.round(n).toLocaleString("en-KE")}`} label="Fuel spend per week" rows={10} height={190} />
        </section>
        <section className="card">
          <div className="card-head"><h2>Log a fill-up</h2></div>
          <ActionForm action={logFuel} submit="Save fill-up" className="grid-form">
            <input type="hidden" name="id" value={x.id} /><input type="hidden" name="org_id" value={x.org_id} />
            <label>Litres<input name="litres" inputMode="decimal" required placeholder="60" /></label>
            <label>Cost (KES)<input name="cost" inputMode="decimal" required placeholder="10290" /></label>
            <label>Odometer (km)<input name="odometer" inputMode="numeric" placeholder={x.odometer_km != null ? String(Math.round(Number(x.odometer_km))) : "84200"} /></label>
            <label>Station<input name="station" placeholder="Rubis Thika Road" /></label>
            <label>Receipt number<input name="receipt" /></label>
            <label>When<input type="datetime-local" name="filled_at" /></label>
          </ActionForm>
        </section>
      </div>

      <div className="split">
        <section className="card scroll">
          <div className="card-head"><h2>Fill-ups</h2><span className="spacer" /><span className="muted">{fl.length}</span></div>
          <table>
            <thead><tr><th>Date</th><th>Station</th><th className="num">Litres</th><th className="num">Cost</th><th className="num">KES/L</th><th className="num">Odometer</th></tr></thead>
            <tbody>
              {fl.slice(0, 30).map((l) => (
                <tr key={l.id}>
                  <td>{when(l.filled_at)}<div className="cell-sub">{l.receipt_ref ?? ""}</div></td>
                  <td>{l.station ?? "—"}</td>
                  <td className="num">{Number(l.litres).toFixed(1)}</td>
                  <td className="num">{ksh(Number(l.cost_cents))}</td>
                  <td className="num">{(Number(l.cost_cents) / 100 / Number(l.litres)).toFixed(2)}</td>
                  <td className="num">{l.odometer_km != null ? Math.round(Number(l.odometer_km)).toLocaleString("en-KE") : "—"}</td>
                </tr>
              ))}
              {!fl.length && <tr><td colSpan={6} className="empty">No fill-ups yet.</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="card">
          <div className="card-head"><h2>Recent trips</h2><span className="spacer" /><span className="muted">{kg(delivered)} delivered</span></div>
          <ul className="feed">
            {ts.map((t) => (
              <li key={t.id}><span><Link href={`/fleet/trips/${t.id}`}>{t.code}</Link> {t.origin_name} → {t.destination_name}, {kg(t.load_kg)}</span><time>{t.status === "delivered" ? when(t.delivered_at) : t.status.replace("_", " ")}</time></li>
            ))}
            {!ts.length && <li><span className="muted">No trips yet.</span><time /></li>}
          </ul>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Vehicle records</h2></div>
        <ActionForm action={saveRecords} submit={canEdit ? "Save records" : "Only fleet managers can edit"} className="grid-form">
          <input type="hidden" name="id" value={x.id} />
          <label>Make<input name="make" defaultValue={x.make ?? ""} disabled={!canEdit} /></label>
          <label>Model<input name="model" defaultValue={x.model ?? ""} disabled={!canEdit} /></label>
          <label>Year<input name="year" inputMode="numeric" defaultValue={x.year ?? ""} disabled={!canEdit} /></label>
          <label>Colour<input name="color" defaultValue={x.color ?? ""} disabled={!canEdit} /></label>
          <label>Payload (kg)<input name="capacity_kg" inputMode="numeric" required defaultValue={x.capacity_kg} disabled={!canEdit} /></label>
          <label>Fuel
            <select name="fuel_type" defaultValue={x.fuel_type} disabled={!canEdit}>
              <option value="diesel">Diesel</option><option value="petrol">Petrol</option><option value="electric">Electric</option><option value="none">None</option>
            </select>
          </label>
          <label>Insurer<input name="insurer" defaultValue={x.insurer ?? ""} disabled={!canEdit} /></label>
          <label>Policy number<input name="insurance_policy" defaultValue={x.insurance_policy ?? ""} disabled={!canEdit} /></label>
          <label>Insurance valid to<input type="date" name="insurance_expiry" defaultValue={x.insurance_expiry ?? ""} disabled={!canEdit} /></label>
          <label>Inspection valid to<input type="date" name="inspection_expiry" defaultValue={x.inspection_expiry ?? ""} disabled={!canEdit} /></label>
        </ActionForm>
      </section>
    </>
  );
}
