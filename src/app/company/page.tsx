import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";
import Plate from "@/components/Plate";
import LocationPicker from "@/components/LocationPicker";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Organization profile" };

const KIND: Record<string, string> = { yard: "Recovery yard", aggregator: "Aggregator", recycler: "Recycler", producer: "Producer or PRO", county: "County government", regulator: "Regulator" };
const COUNTIES = ["Nairobi", "Kiambu", "Machakos", "Kajiado", "Mombasa", "Kisumu", "Nakuru", "Uasin Gishu", "Kilifi", "Kwale", "Nyeri", "Murang'a", "Meru", "Embu", "Kakamega", "Bungoma", "Kericho", "Kisii", "Laikipia", "Narok", "Other"];

async function saveOrg(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const name = String(f.get("name") ?? "").trim();
  if (name.length < 2) return { error: "Enter the organization's name." };
  const db = await supabaseServer();
  const { error } = await db.from("organizations").update({
    name, phone: String(f.get("phone") ?? "").replace(/\D/g, "") || null, email: f.get("email") || null,
    county: f.get("county") || null, kra_pin: String(f.get("kra_pin") ?? "").toUpperCase() || null,
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Organization saved" };
}

async function saveSite(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const lat = Number(f.get("lat")), lng = Number(f.get("lng"));
  if (!f.get("lat")) return { error: "Pin the location first: search, use your location, or tap the map." };
  if (!(lat > -5 && lat < 5.5 && lng > 33.5 && lng < 42.5)) return { error: "That pin isn't in Kenya. Move it to the right place." };
  const db = await supabaseServer();
  const row = { name: String(f.get("name") ?? "").trim() || "Main site", ward: f.get("ward") || null, county: f.get("county") || null, lat, lng };
  const id = String(f.get("id") ?? "");
  const { error } = id ? await db.from("sites").update(row).eq("id", id) : await db.from("sites").insert({ ...row, org_id: f.get("org_id") });
  if (error) return { error: error.message };
  revalidatePath("/company");
  return { ok: id ? "Location saved" : "Site added" };
}

type Org = { id: string; name: string; kind: string; county: string | null; phone: string | null; email: string | null; kra_pin: string | null; created_at: string; has_fleet: boolean };
type Site = { id: string; name: string; ward: string | null; county: string | null; lat: number | null; lng: number | null };

export default async function Company() {
  const me = await requirePortal("/company");
  if (me.role === "org_admin") redirect("/org/settings");
  const db = await supabaseServer();
  const [{ data: org }, { data: sites }, { data: vehicles }, { count: members }] = await Promise.all([
    db.from("organizations").select("*").eq("id", me.org_id!).maybeSingle(),
    db.from("sites").select("id, name, ward, county, lat, lng").eq("org_id", me.org_id!).eq("active", true).order("created_at"),
    db.from("vehicles").select("id, reg_no, kind, status, make, model, capacity_kg, last_lat, last_lng, driver_name").eq("org_id", me.org_id!).eq("active", true).order("reg_no"),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("org_id", me.org_id!),
  ]);
  if (!org) return <section className="card empty">You aren&apos;t linked to an organization yet. Ask your admin to add you.</section>;
  const o = org as Org;
  const ss = (sites ?? []) as Site[];
  const vs = (vehicles ?? []) as { id: string; reg_no: string; kind: string; status: string; make: string | null; model: string | null; capacity_kg: number; last_lat: number | null; last_lng: number | null; driver_name: string | null }[];
  const canEdit = false; // admins edit under Settings
  const places: MapPlace[] = ss.filter((s) => s.lat != null && s.lng != null).map((s) => ({ lat: Number(s.lat), lng: Number(s.lng), label: `${o.name}, ${s.name}`, kind: o.kind === "recycler" ? "recycler" : "yard" }));
  const mv: MapVehicle[] = o.has_fleet ? vs.map((v) => ({ id: v.id, reg_no: v.reg_no, status: v.status, lat: v.last_lat, lng: v.last_lng, kind: v.kind })) : [];
  const initials = o.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  // Drivers see who they work for and where, not the company's settings.
  if (me.role === "driver") {
    return (
      <>
        <header className="co-head">
          <span className="co-mark" aria-hidden="true">{initials}</span>
          <div><h1>{o.name}</h1><p className="muted">{KIND[o.kind] ?? o.kind}{o.county ? ` · ${o.county}` : ""} · you drive for this company</p></div>
        </header>
        <div className="co-grid">
          <section className="card co-map">
            <div className="card-head"><h2>Where we are</h2></div>
            {places.length ? <LiveMap places={places} vehicles={mv} height={360} live={false} /> : <p className="empty">The company hasn't pinned its yard yet.</p>}
          </section>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Contact</h2>
            <dl className="co-contact">
              {o.phone && <div><dt>Office</dt><dd><a href={`tel:+${o.phone.replace(/\D/g, "")}`}>{o.phone}</a></dd></div>}
              {o.email && <div><dt>Email</dt><dd><a href={`mailto:${o.email}`}>{o.email}</a></dd></div>}
              {ss.map((x) => <div key={x.id}><dt>{x.name}</dt><dd>{[x.ward, x.county].filter(Boolean).join(", ") || "—"}</dd></div>)}
            </dl>
            <Link className="btn secondary" href="/drive#issue">Tell your manager about a problem</Link>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <header className="co-head">
        <span className="co-mark" aria-hidden="true">{initials}</span>
        <div>
          <h1>{o.name}</h1>
          <p className="muted">{KIND[o.kind] ?? o.kind} · {o.county ?? "County not set"} · {members ?? 0} people · on MatXchange since {new Date(o.created_at).toLocaleDateString("en-KE", { month: "long", year: "numeric" })}</p>
        </div>
        {canEdit && <Link className="btn secondary" href="/org/settings">Team & sites</Link>}
      </header>

      <div className="co-grid">
        <section className="card co-map">
          <div className="card-head"><h2>How you appear on the map</h2><span className="spacer" /><span className="muted">{ss.length} site{ss.length === 1 ? "" : "s"}{o.has_fleet ? ` · ${vs.length} vehicles` : ""}</span></div>
          {places.length ? <LiveMap places={places} vehicles={mv} height={360} live={false} /> : <p className="empty">No location yet. Add your site below so collectors and buyers can find you.</p>}
          <p className="cell-sub" style={{ margin: ".6rem 0 0" }}>Collectors see your sites and buying prices under Where to sell. Recyclers see you when you list lots on the marketplace.</p>
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0 }}>Details</h2>
          <ActionForm action={saveOrg} submit={canEdit ? "Save details" : "Only your admin can edit"} className="grid-form one">
            <input type="hidden" name="id" value={o.id} />
            <label>Name<input name="name" defaultValue={o.name} required disabled={!canEdit} /></label>
            <label>Phone<input name="phone" defaultValue={o.phone ?? ""} inputMode="tel" placeholder="0712 345 678" disabled={!canEdit} /></label>
            <label>Email <span className="opt">optional</span><input name="email" type="email" defaultValue={o.email ?? ""} disabled={!canEdit} /></label>
            <label>County
              <select name="county" defaultValue={o.county ?? ""} disabled={!canEdit}>
                <option value="">Choose…</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={o.kra_pin ?? ""} placeholder="P051234567X" disabled={!canEdit} /></label>
            <p className="form-note">Email and KRA PIN are optional. Your KRA PIN only appears on invoices you send. It is never shown to collectors, buyers, other companies or on the map.</p>
          </ActionForm>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Locations</h2><span className="spacer" /><span className="muted">where your yard, hub or plant is</span></div>
        <div className="co-sites">
          {ss.map((s) => (
            <ActionForm key={s.id} action={saveSite} submit={canEdit ? "Save location" : "View only"} className="co-site">
              <input type="hidden" name="id" value={s.id} />
              <label>Site name<input name="name" defaultValue={s.name} disabled={!canEdit} /></label>
              <label>Ward<input name="ward" defaultValue={s.ward ?? ""} disabled={!canEdit} /></label>
              <label>County<input name="county" defaultValue={s.county ?? o.county ?? ""} disabled={!canEdit} /></label>
              <LocationPicker lat={s.lat} lng={s.lng} required disabled={!canEdit} />
            </ActionForm>
          ))}
          {canEdit && (
            <ActionForm action={saveSite} submit="Add site" className="co-site new">
              <input type="hidden" name="org_id" value={o.id} />
              <label>Site name<input name="name" placeholder="e.g. Dandora hub" required /></label>
              <label>Ward<input name="ward" /></label>
              <label>County<input name="county" defaultValue={o.county ?? ""} /></label>
              <LocationPicker required />
            </ActionForm>
          )}
        </div>
      </section>

      {o.has_fleet && (
        <section className="card">
          <div className="card-head"><h2>Vehicles</h2><span className="spacer" /><Link href="/fleet">Open fleet</Link></div>
          <ul className="co-veh">
            {vs.map((v) => (
              <li key={v.id}>
                <Plate reg={v.reg_no} size="sm" href={`/fleet/vehicles/${v.id}`} />
                <span>{[v.make, v.model].filter(Boolean).join(" ") || v.kind}</span>
                <span className="muted">{kg(v.capacity_kg)} · {v.driver_name ?? "no driver"}</span>
                <span className={`fx-state ${v.status}`}>{v.status === "on_trip" ? "On route" : v.status === "maintenance" ? "Maintenance" : "Available"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
