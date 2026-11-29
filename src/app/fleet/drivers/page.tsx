import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import Plate from "@/components/Plate";
import { docState } from "@/lib/fleet";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Drivers" };

const PERIOD: Record<string, string> = { monthly: "a month", weekly: "a week", daily: "a day", per_trip: "a trip" };

async function saveDriver(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const name = String(f.get("full_name") ?? "").trim();
  if (!name) return { error: "Enter the driver's name." };
  const pay = String(f.get("pay") ?? "").replace(/[^\d.]/g, "");
  const row = {
    full_name: name, phone: String(f.get("phone") ?? "").replace(/\D/g, "").replace(/^0/, "254") || null,
    national_id: f.get("national_id") || null, licence_no: String(f.get("licence_no") ?? "").toUpperCase() || null,
    licence_classes: String(f.get("licence_classes") ?? "").toUpperCase() || null, licence_expiry: f.get("licence_expiry") || null,
    psv_badge_expiry: f.get("psv_badge_expiry") || null, pay_cents: pay ? Math.round(Number(pay) * 100) : null,
    pay_period: f.get("pay_period") || "monthly", user_id: f.get("user_id") || null, started_on: f.get("started_on") || null,
  };
  const db = await supabaseServer();
  const id = String(f.get("id") ?? "");
  const { data, error } = id ? await db.from("drivers").update(row).eq("id", id).select("id").single()
    : await db.from("drivers").insert({ ...row, org_id: f.get("org_id") }).select("id").single();
  if (error) return { error: error.message };
  const veh = String(f.get("vehicle_id") ?? "");
  if (veh) await db.from("vehicles").update({ driver_id: data.id, driver_name: name, driver_phone: row.phone, driver_user_id: row.user_id }).eq("id", veh);
  revalidatePath("/fleet/drivers");
  return { ok: id ? "Driver saved" : "Driver added" };
}

async function removeDriver(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("drivers").update({ active: false }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/fleet/drivers");
  return { ok: "Driver removed" };
}

type D = { id: string; user_id: string | null; full_name: string; phone: string | null; national_id: string | null; licence_no: string | null; licence_classes: string | null; licence_expiry: string | null; psv_badge_expiry: string | null; pay_cents: number | null; pay_period: string; started_on: string | null };
type V = { id: string; reg_no: string; kind: string; status: string; driver_id: string | null; driver_name: string | null };

export default async function Drivers() {
  const me = await requirePortal("/fleet");
  const db = await supabaseServer();
  const [{ data: drivers }, { data: vehicles }, { data: appUsers }, { data: trips }] = await Promise.all([
    db.from("drivers").select("*").eq("org_id", me.org_id!).eq("active", true).order("full_name"),
    db.from("vehicles").select("id, reg_no, kind, status, driver_id, driver_name").eq("org_id", me.org_id!).eq("active", true).order("reg_no"),
    db.from("profiles").select("id, full_name").eq("org_id", me.org_id!).eq("role", "driver"),
    db.from("trips").select("vehicle_id, status, delivered_at").eq("org_id", me.org_id!).gte("planned_at", new Date(Date.now() - 30 * 864e5).toISOString()),
  ]);
  const ds = (drivers ?? []) as D[];
  const vs = (vehicles ?? []) as V[];
  const truckOf = (d: D) => vs.find((v) => v.driver_id === d.id) ?? vs.find((v) => !v.driver_id && v.driver_name === d.full_name);
  const tripsOf = (v?: V) => (v ? ((trips ?? []) as { vehicle_id: string; status: string }[]).filter((t) => t.vehicle_id === v.id && t.status === "delivered").length : 0);
  const monthly = (d: D) => !d.pay_cents ? 0 : d.pay_period === "weekly" ? d.pay_cents * 4.33 : d.pay_period === "daily" ? d.pay_cents * 26 : d.pay_period === "per_trip" ? d.pay_cents * tripsOf(truckOf(d)) : d.pay_cents;
  const payroll = ds.reduce((a, d) => a + monthly(d), 0);
  const expired = ds.filter((d) => docState(d.licence_expiry).k === "bad");
  const soon = ds.filter((d) => docState(d.licence_expiry).k === "soon");
  const canEdit = ["org_admin", "fleet_manager"].includes(me.role);
  const users = (appUsers ?? []) as { id: string; full_name: string | null }[];

  const Fields = ({ d }: { d?: D }) => (
    <>
      <label>Full name<input name="full_name" defaultValue={d?.full_name} required disabled={!canEdit} /></label>
      <label>Phone<input name="phone" defaultValue={d?.phone ?? ""} inputMode="tel" placeholder="0712 345 678" disabled={!canEdit} /></label>
      <label>National ID<input name="national_id" defaultValue={d?.national_id ?? ""} disabled={!canEdit} /></label>
      <label>Licence number<input name="licence_no" defaultValue={d?.licence_no ?? ""} disabled={!canEdit} /></label>
      <label>Licence classes<input name="licence_classes" defaultValue={d?.licence_classes ?? ""} placeholder="B, C, CE" disabled={!canEdit} /></label>
      <label>Licence valid to<input type="date" name="licence_expiry" defaultValue={d?.licence_expiry ?? ""} disabled={!canEdit} /></label>
      <label>PSV badge valid to (if any)<input type="date" name="psv_badge_expiry" defaultValue={d?.psv_badge_expiry ?? ""} disabled={!canEdit} /></label>
      <label>Pay (KES)<input name="pay" inputMode="decimal" defaultValue={d?.pay_cents ? d.pay_cents / 100 : ""} placeholder="45,000" disabled={!canEdit} /></label>
      <label>Paid
        <select name="pay_period" defaultValue={d?.pay_period ?? "monthly"} disabled={!canEdit}>
          <option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="daily">Daily</option><option value="per_trip">Per trip</option>
        </select>
      </label>
      <label>Drives
        <select name="vehicle_id" defaultValue={d ? truckOf(d)?.id ?? "" : ""} disabled={!canEdit}>
          <option value="">No vehicle</option>{vs.map((v) => <option key={v.id} value={v.id}>{v.reg_no}</option>)}
        </select>
      </label>
      <label>Driver app login
        <select name="user_id" defaultValue={d?.user_id ?? ""} disabled={!canEdit}>
          <option value="">Not on the app</option>{users.map((u) => <option key={u.id} value={u.id}>{u.full_name ?? "Driver"}</option>)}
        </select>
      </label>
      <label>Started on<input type="date" name="started_on" defaultValue={d?.started_on ?? ""} disabled={!canEdit} /></label>
    </>
  );

  return (
    <>
      <div className="crumbs"><Link href="/fleet">Fleet</Link><span>›</span><span>Drivers</span></div>
      <header className="wl-head">
        <div><h1>Drivers</h1><p className="muted">Licences, the trucks they drive and what they&apos;re paid. We email you and the driver before a licence runs out.</p></div>
        {canEdit && <a className="btn" href="#add">Add a driver</a>}
      </header>

      {(expired.length > 0 || soon.length > 0) && (
        <div className={`alertbar ${expired.length ? "bad" : "soon"}`} role="alert">
          <b>{expired.length ? `${expired.length} driver${expired.length > 1 ? "s" : ""} with an expired licence` : `${soon.length} licence${soon.length > 1 ? "s" : ""} expiring within 30 days`}</b>
          <span>{expired.length ? `Keep ${expired.map((d) => d.full_name).join(", ")} off the road until renewed. Driving on an expired licence risks fines and an impounded truck.` : `${soon.map((d) => d.full_name).join(", ")} should renew on eCitizen soon.`}</span>
        </div>
      )}

      <div className="mo-kpis">
        <div className="mo-kpi"><span>Drivers</span><b>{ds.length}</b><em>{ds.filter((d) => d.user_id).length} on the driver app</em></div>
        <div className="mo-kpi"><span>Monthly driver pay</span><b>{kes(Math.round(payroll))}</b><em>daily and weekly pay worked out per month</em></div>
        <div className={`mo-kpi ${expired.length ? "warn" : ""}`}><span>Licences expired</span><b>{expired.length}</b><em>{soon.length} more within 30 days</em></div>
        <div className="mo-kpi"><span>Trucks without a driver</span><b>{vs.filter((v) => !ds.some((d) => truckOf(d)?.id === v.id)).length}</b><em>of {vs.length} vehicles</em></div>
      </div>

      <div className="dr-grid">
        {ds.map((d) => {
          const v = truckOf(d), lic = docState(d.licence_expiry), psv = d.psv_badge_expiry ? docState(d.psv_badge_expiry) : null;
          return (
            <article key={d.id} className={`dr ${lic.k}`}>
              <header>
                <span className="avatar">{d.full_name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
                <div><b>{d.full_name}</b><span className="cell-sub">{d.phone ? `+${d.phone}` : "No phone"}{d.user_id ? " · driver app" : ""}</span></div>
                {d.phone && <a className="fx-round sm" href={`tel:+${d.phone}`} aria-label={`Call ${d.full_name}`}><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a>}
              </header>
              <dl>
                <div><dt>Drives</dt><dd>{v ? <Plate reg={v.reg_no} size="sm" href={`/fleet/vehicles/${v.id}`} /> : <span className="muted">No vehicle</span>}</dd></div>
                <div><dt>Licence</dt><dd>{d.licence_no ?? "—"}{d.licence_classes ? ` · class ${d.licence_classes}` : ""}</dd></div>
                <div><dt>Valid to</dt><dd className={`doc ${lic.k}`}>{lic.label}</dd></div>
                {psv && <div><dt>PSV badge</dt><dd className={`doc ${psv.k}`}>{psv.label}</dd></div>}
                <div><dt>Pay</dt><dd>{d.pay_cents ? `${kes(d.pay_cents)} ${PERIOD[d.pay_period]}` : "Not set"}</dd></div>
                <div><dt>Delivered, 30 days</dt><dd>{tripsOf(v)} trip{tripsOf(v) === 1 ? "" : "s"}</dd></div>
              </dl>
              {canEdit && (
                <details className="dr-edit">
                  <summary className="btn secondary">Edit</summary>
                  <ActionForm action={saveDriver} submit="Save driver" className="grid-form">
                    <input type="hidden" name="id" value={d.id} /><Fields d={d} />
                  </ActionForm>
                  <ActionForm action={removeDriver} submit="Remove driver" variant="danger" confirm={`Remove ${d.full_name}? Their trips stay on record.`}>
                    <input type="hidden" name="id" value={d.id} />
                  </ActionForm>
                </details>
              )}
            </article>
          );
        })}
        {!ds.length && <div className="card empty">No drivers yet. Add your first driver below.</div>}
      </div>

      {canEdit && (
        <section className="card" id="add" style={{ marginTop: "1rem" }}>
          <h2 style={{ marginTop: 0 }}>Add a driver</h2>
          <ActionForm action={saveDriver} submit="Add driver" className="grid-form">
            <input type="hidden" name="org_id" value={me.org_id!} /><Fields />
          </ActionForm>
        </section>
      )}
    </>
  );
}
