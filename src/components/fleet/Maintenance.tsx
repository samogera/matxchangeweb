import ActionForm from "@/components/ActionForm";
import { supabaseServer } from "@/lib/supabase/server";
import { kes } from "@/lib/format";
import { addMaintenance, completeMaintenance } from "@/app/fleet/vehicles/actions";

const KIND: Record<string, string> = { service: "Service", repair: "Repair", tyres: "Tyres", parts: "Parts", bodywork: "Bodywork", electrical: "Electrical", other: "Other" };
type M = { id: string; kind: string; description: string; cost_cents: number; odometer_km: number | null; done_on: string | null; status: string; next_due_on: string | null; next_due_km: number | null; vendors: { name: string; phone: string | null } | null };
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Service and repair history of a vehicle: what was done, where, what it cost and when the next one is due. */
export default async function Maintenance({ orgId, vehicleId, canEdit, odometer }: { orgId: string; vehicleId: string; canEdit: boolean; odometer: number | null }) {
  const db = await supabaseServer();
  const [{ data }, { data: vendors }] = await Promise.all([
    db.from("vehicle_maintenance").select("id, kind, description, cost_cents, odometer_km, done_on, status, next_due_on, next_due_km, vendors(name, phone)").eq("vehicle_id", vehicleId).order("done_on", { ascending: false }),
    db.from("vendors").select("id, name, kind").eq("org_id", orgId).eq("active", true).in("kind", ["garage", "parts", "tyres", "inspection", "other"]).order("name"),
  ]);
  const ms = (data ?? []) as unknown as M[];
  const done = ms.filter((m) => m.status === "done");
  const year = done.filter((m) => m.done_on && Date.parse(m.done_on) > Date.now() - 365 * 864e5).reduce((a, m) => a + Number(m.cost_cents), 0);
  const booked = ms.filter((m) => m.status === "scheduled").sort((a, b) => (a.done_on ?? "").localeCompare(b.done_on ?? ""));
  const next = done.map((m) => m.next_due_on).filter(Boolean).sort().find((x) => x! >= new Date().toISOString().slice(0, 10));
  const nextKm = done.map((m) => m.next_due_km).filter((x) => x != null).map(Number).sort((a, b) => a - b).find((x) => odometer == null || x >= odometer);
  return (
    <div className="mtn">
      <div className="mt-sum">
        <div><span>Spent, last 12 months</span><b>{kes(year)}</b></div>
        <div><span>Jobs done</span><b>{done.length}</b></div>
        <div className={next && Date.parse(next) - Date.now() < 14 * 864e5 ? "warn" : undefined}><span>Next service</span><b>{next ? d(next) : booked[0] ? d(booked[0].done_on) : "Not set"}</b>{nextKm != null && <em>or at {Math.round(nextKm).toLocaleString("en-KE")} km{odometer != null ? `, ${Math.max(0, Math.round(nextKm - odometer)).toLocaleString("en-KE")} km to go` : ""}</em>}</div>
      </div>
      {booked.length > 0 && (
        <ul className="mt-list booked">
          {booked.map((m) => (
            <li key={m.id}>
              <span className="mt-k">{KIND[m.kind]}</span>
              <div><b>{m.description}</b><span className="cell-sub">Booked for {d(m.done_on)}{m.vendors ? ` at ${m.vendors.name}` : ""}{m.cost_cents ? ` · quoted ${kes(m.cost_cents)}` : ""}</span></div>
              {canEdit && (
                <ActionForm action={completeMaintenance} submit="Mark done" variant="secondary" className="inline">
                  <input type="hidden" name="id" value={m.id} /><input type="hidden" name="vehicle_id" value={vehicleId} />
                  <input name="cost" inputMode="decimal" placeholder="Final cost (KES)" aria-label="Final cost" />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-list">
        {done.map((m) => (
          <li key={m.id}>
            <span className="mt-k">{KIND[m.kind]}</span>
            <div><b>{m.description}</b><span className="cell-sub">{d(m.done_on)}{m.vendors ? ` · ${m.vendors.name}` : ""}{m.odometer_km ? ` · ${Math.round(Number(m.odometer_km)).toLocaleString("en-KE")} km` : ""}</span></div>
            <b className="mt-cost">{kes(m.cost_cents)}</b>
          </li>
        ))}
        {!done.length && <li className="muted">No service history yet.</li>}
      </ul>
      {canEdit && (
        <details className="vd-add">
          <summary className="btn">Add a service or repair</summary>
          <ActionForm action={addMaintenance} submit="Save" className="grid-form">
            <input type="hidden" name="org_id" value={orgId} /><input type="hidden" name="vehicle_id" value={vehicleId} />
            <label>Type<select name="kind" defaultValue="service">{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>What was done<input name="description" placeholder="e.g. Oil and filters, brake pads" required /></label>
            <label>Garage or shop
              <select name="vendor_id" defaultValue=""><option value="">Choose…</option>{(vendors ?? []).map((v: { id: string; name: string }) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
            </label>
            <label>Or a new garage<input name="new_vendor" placeholder="Name, saved to your suppliers" /></label>
            <label>Cost (KES)<input name="cost" inputMode="decimal" placeholder="18,500" /></label>
            <label>Odometer (km)<input name="odometer" inputMode="numeric" placeholder={odometer != null ? String(Math.round(odometer)) : ""} /></label>
            <label>Status<select name="status" defaultValue="done"><option value="done">Done</option><option value="scheduled">Booked for later</option></select></label>
            <label>Date (done or booked)<input type="date" name="done_on" /></label>
            <label>Next service by date<input type="date" name="next_due_on" /></label>
            <label>Next service at (km)<input name="next_due_km" inputMode="numeric" /></label>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
