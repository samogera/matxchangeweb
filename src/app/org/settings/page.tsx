import ActionForm from "@/components/ActionForm";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";
import { saveOrg } from "./actions";
import { COUNTIES, KIND, settingsContext } from "./data";

export const metadata = { title: "Settings" };

export default async function OrganizationSettings() {
  const { me, db, org, sites } = await settingsContext();
  const [{ data: vehicles }, { count: members }] = await Promise.all([
    db.from("vehicles").select("id, reg_no, kind, status, last_lat, last_lng").eq("org_id", me.org_id!).eq("active", true),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("org_id", me.org_id!),
  ]);
  const places: MapPlace[] = sites.filter((s) => s.active && s.lat != null).map((s) => ({ lat: Number(s.lat), lng: Number(s.lng), label: `${org?.name}, ${s.name}`, kind: org?.kind === "recycler" ? "recycler" : "yard" }));
  const mv: MapVehicle[] = org?.has_fleet ? ((vehicles ?? []) as { id: string; reg_no: string; kind: string; status: string; last_lat: number | null; last_lng: number | null }[]).map((v) => ({ id: v.id, reg_no: v.reg_no, status: v.status, lat: v.last_lat, lng: v.last_lng, kind: v.kind })) : [];
  const initials = (org?.name ?? "?").split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();
  return (
    <>
      <section className="card st-sec st-id">
        <span className="co-mark" aria-hidden="true">{initials}</span>
        <div><h2>{org?.name}</h2><p className="muted">{KIND[org?.kind] ?? org?.kind} · {org?.county ?? "County not set"} · {members ?? 0} people · on MatXchange since {new Date(org?.created_at).toLocaleDateString("en-KE", { month: "long", year: "numeric" })}</p></div>
      </section>
      <section className="card st-sec">
        <div className="st-h"><h2>Details</h2><p>How collectors, buyers, clients and MatXchange reach you.</p></div>
        <ActionForm action={saveOrg} submit="Save details" className="grid-form">
          <input type="hidden" name="id" value={org?.id} />
          <label>Name<input name="name" defaultValue={org?.name} required /></label>
          <label>Phone<input name="phone" defaultValue={org?.phone ?? ""} inputMode="tel" placeholder="0712 345 678" /></label>
          <label>Email <span className="opt">optional</span><input name="email" type="email" defaultValue={org?.email ?? ""} /></label>
          <label>County<select name="county" defaultValue={org?.county ?? ""}><option value="">Choose…</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Opening hours <span className="opt">optional</span><input name="open_hours" defaultValue={org?.open_hours ?? ""} placeholder="Mon to Sat, 7 am to 6 pm" /></label>
          <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={org?.kra_pin ?? ""} placeholder="P051234567X" /></label>
          <p className="form-note">Email, opening hours and KRA PIN are optional. The KRA PIN only appears on invoices you send and is never shown to collectors, buyers or on the map. Opening hours show to collectors under Where to sell.</p>
        </ActionForm>
      </section>
      <section className="card st-sec" style={{ paddingBottom: 0 }}>
        <div className="st-h"><h2>How you appear on the map</h2><p>Collectors see your sites and prices under Where to sell. Change pins under <a href="/org/settings/locations">Locations</a>.</p></div>
        <div className="st-map">{places.length ? <LiveMap places={places} vehicles={mv} height={340} live={false} /> : <p className="empty">No location yet. <a href="/org/settings/locations">Pin your yard</a>.</p>}</div>
      </section>
    </>
  );
}
