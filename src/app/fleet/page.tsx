import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, normalisePhone, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Truck from "@/components/Truck";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Fleet" };

type Vehicle = {
  id: string; reg_no: string; kind: string; make_model: string | null; capacity_kg: number; driver_name: string | null;
  driver_phone: string | null; driver_user_id: string | null; status: string; last_ping_at: string | null; active: boolean;
};
type Trip = { id: string; vehicle_id: string; code: string; status: string; load_kg: number; destination_name: string };

async function addVehicle(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const phone = f.get("driver_phone") ? normalisePhone(String(f.get("driver_phone"))) : null;
  const { error } = await db.from("vehicles").insert({
    org_id: f.get("org_id"), reg_no: String(f.get("reg_no")).toUpperCase().trim(), kind: f.get("kind"),
    make_model: f.get("make_model") || null, capacity_kg: Number(f.get("capacity_kg")),
    driver_name: f.get("driver_name") || null, driver_phone: phone, driver_user_id: f.get("driver_user_id") || null,
  });
  if (error) return { error: error.code === "23505" ? "A vehicle with that registration is already in your fleet." : error.message };
  revalidatePath("/fleet");
  return { ok: "Vehicle added" };
}

async function updateVehicle(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("vehicles").update({
    status: f.get("status"), driver_user_id: f.get("driver_user_id") || null,
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/fleet");
  return { ok: "Saved" };
}

export default async function Fleet() {
  const me = await requirePortal("/fleet");
  const db = await supabaseServer();
  const [{ data: vehicles }, { data: live }, { data: drivers }] = await Promise.all([
    db.from("vehicles").select("*").eq("org_id", me.org_id!).eq("active", true).order("reg_no"),
    db.from("trips").select("id, vehicle_id, code, status, load_kg, destination_name").eq("org_id", me.org_id!)
      .in("status", ["planned", "loading", "in_transit", "arrived"]),
    db.from("profiles").select("id, full_name, phone").eq("org_id", me.org_id!).eq("role", "driver").order("full_name"),
  ]);
  const vs = (vehicles ?? []) as Vehicle[];
  const tripBy = new Map<string, Trip>(((live ?? []) as Trip[]).map((t) => [t.vehicle_id, t] as const));
  const onRoad = vs.filter((v) => v.status === "on_trip").length;
  const capacity = vs.reduce((a, v) => a + Number(v.capacity_kg), 0);
  const loaded = [...tripBy.values()].reduce((a, t) => a + Number(t.load_kg), 0);
  const isAdmin = me.role === "org_admin";
  const driverOptions = (drivers ?? []).map((d: { id: string; full_name: string | null; phone: string | null }) => (
    <option key={d.id} value={d.id}>{d.full_name ?? d.phone ?? "Driver"}</option>
  ));

  return (
    <>
      <PageHeader title="Fleet" description="Your trucks, their drivers and how full they are right now.">
        <Link className="btn secondary" href="/fleet/trips">Live tracking</Link>
        <Link className="btn" href="/fleet/trips#new">Plan a trip</Link>
      </PageHeader>

      <div className="grid">
        <Kpi lead label="Vehicles" value={vs.length} hint={`${kg(capacity)} total capacity`} />
        <Kpi label="On the road" value={onRoad} hint={`${vs.length - onRoad} available or parked`} />
        <Kpi label="Loaded now" value={kg(loaded)} hint={capacity ? `${Math.round((100 * loaded) / capacity)}% of fleet capacity` : "—"} />
        <Kpi label="Drivers" value={drivers?.length ?? 0} hint="with the driver app" />
      </div>

      <div className="vgrid">
        {vs.map((v) => {
          const t = tripBy.get(v.id);
          const pct = t ? (100 * Number(t.load_kg)) / Number(v.capacity_kg) : 0;
          return (
            <section key={v.id} className="card" style={{ marginBottom: 0 }}>
              <div className="row">
                <div>
                  <div className="cell-main">{v.reg_no}</div>
                  <div className="cell-sub">{v.make_model ?? v.kind} · {kg(v.capacity_kg)}</div>
                </div>
                <span className="spacer" />
                <Status s={v.status === "on_trip" ? "in_transit" : v.status} />
              </div>
              <div style={{ margin: "1rem 0 .5rem" }}><Truck pct={pct} kind={v.kind} label={`${v.reg_no} ${Math.round(pct)}% loaded`} /></div>
              {t ? (
                <p style={{ margin: 0 }}>
                  <Link className="row-link" href={`/fleet/trips/${t.id}`}>{t.code}</Link>
                  <span className="muted"> to {t.destination_name}, {kg(t.load_kg)}</span>
                </p>
              ) : <p className="muted" style={{ margin: 0 }}>No trip assigned</p>}
              <p className="cell-sub" style={{ margin: ".4rem 0 0" }}>
                Driver: {v.driver_name ?? "not set"}{v.driver_phone ? `, ${v.driver_phone}` : ""} · last GPS {when(v.last_ping_at)}
              </p>
              {isAdmin && (
                <div style={{ marginTop: ".8rem" }}>
                  <ActionForm action={updateVehicle} submit="Save" variant="secondary">
                    <input type="hidden" name="id" value={v.id} />
                    <select name="status" defaultValue={v.status} aria-label="Status">
                      <option value="available">Available</option><option value="on_trip">On trip</option><option value="maintenance">Maintenance</option>
                    </select>
                    <select name="driver_user_id" defaultValue={v.driver_user_id ?? ""} aria-label="Driver app login">
                      <option value="">No driver login</option>{driverOptions}
                    </select>
                  </ActionForm>
                </div>
              )}
            </section>
          );
        })}
        {!vs.length && <div className="card empty">No vehicles yet. Add your first truck below.</div>}
      </div>

      {isAdmin && (
        <section className="card" style={{ marginTop: "1rem" }}>
          <h2>Add a vehicle</h2>
          <ActionForm action={addVehicle} submit="Add vehicle" className="grid-form">
            <input type="hidden" name="org_id" value={me.org_id!} />
            <label>Registration<input name="reg_no" required placeholder="KDA 123X" /></label>
            <label>Type
              <select name="kind" defaultValue="truck">
                <option value="truck">Truck</option><option value="lorry">Lorry</option><option value="pickup">Pickup</option>
                <option value="van">Van</option><option value="tuktuk">Tuk-tuk</option><option value="handcart">Handcart</option>
              </select>
            </label>
            <label>Make and model<input name="make_model" placeholder="Isuzu FRR" /></label>
            <label>Capacity (kg)<input name="capacity_kg" inputMode="numeric" required placeholder="5000" /></label>
            <label>Driver name<input name="driver_name" /></label>
            <label>Driver phone<input name="driver_phone" placeholder="07…" /></label>
            <label>Driver app login
              <select name="driver_user_id" defaultValue=""><option value="">None yet</option>{driverOptions}</select>
            </label>
          </ActionForm>
          <p className="muted" style={{ marginBottom: 0 }}>
            To give a driver the phone app, invite them under Team & sites with the role Driver, then pick them here.
          </p>
        </section>
      )}
    </>
  );
}
