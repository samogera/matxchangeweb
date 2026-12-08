import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg } from "@/lib/format";
import { logoUrl } from "@/lib/logo";
import Plate from "@/components/Plate";

export const metadata = { title: "Organization profile" };

const KIND: Record<string, string> = { yard: "Recovery yard", aggregator: "Aggregator", recycler: "Recycler", producer: "Producer or PRO", county: "County government", waste_partner: "Waste partner", regulator: "Regulator" };

type Org = { id: string; name: string; kind: string; county: string | null; phone: string | null; email: string | null; website: string | null; address: string | null;
  contact_name: string | null; logo_path: string | null; open_hours: string | null; created_at: string; has_fleet: boolean };
type Site = { id: string; name: string; ward: string | null; county: string | null };

// A simple read-only profile for the team. Admins change these details under Settings.
export default async function Company() {
  const me = await requirePortal("/company");
  if (me.role === "org_admin") redirect("/org/settings");
  const db = await supabaseServer();
  const [{ data: org }, { data: sites }, { data: vehicles }, { count: members }] = await Promise.all([
    db.from("organizations").select("id, name, kind, county, phone, email, website, address, contact_name, logo_path, open_hours, created_at, has_fleet").eq("id", me.org_id!).maybeSingle(),
    db.from("sites").select("id, name, ward, county").eq("org_id", me.org_id!).eq("active", true).order("created_at"),
    db.from("vehicles").select("id, reg_no, kind, status, make, model, capacity_kg, driver_name").eq("org_id", me.org_id!).eq("active", true).order("reg_no"),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("org_id", me.org_id!),
  ]);
  if (!org) return <section className="card empty">You aren&apos;t linked to an organization yet. Ask your admin to add you.</section>;
  const o = org as Org;
  const ss = (sites ?? []) as Site[];
  const vs = (vehicles ?? []) as { id: string; reg_no: string; kind: string; status: string; make: string | null; model: string | null; capacity_kg: number; driver_name: string | null }[];
  const initials = o.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const phone = o.phone ? `+${o.phone.replace(/\D/g, "")}` : null;
  const f = (k: string, v: React.ReactNode): [string, React.ReactNode] => [k, v];
  const facts = [
    f("Type", KIND[o.kind] ?? o.kind),
    f("County", o.county),
    f("Phone", phone && <a href={`tel:${phone}`}>{phone}</a>),
    f("Email", o.email && <a href={`mailto:${o.email}`}>{o.email}</a>),
    f("Website", o.website && <a href={o.website.startsWith("http") ? o.website : `https://${o.website}`} target="_blank" rel="noreferrer">{o.website.replace(/^https?:\/\//, "")}</a>),
    f("Address", o.address),
    f("Contact person", o.contact_name),
    f("Opening hours", o.open_hours),
    f("Team", me.role === "driver" ? null : `${members ?? 0} ${members === 1 ? "person" : "people"}`),
    f("On MatXchange since", new Date(o.created_at).toLocaleDateString("en-KE", { month: "long", year: "numeric" })),
  ].filter((x) => !!x[1]);

  return (
    <div className="cp">
      <header className="cp-head">
        {o.logo_path
          ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="cp-logo" src={logoUrl(o.logo_path)} alt={`${o.name} logo`} />
          : <span className="cp-logo cp-mark" aria-hidden="true">{initials}</span>}
        <div>
          <h1>{o.name}</h1>
          <p className="muted">{KIND[o.kind] ?? o.kind}{o.county ? ` in ${o.county}` : ""}{me.role === "driver" ? " · you drive for this company" : ""}</p>
        </div>
      </header>

      <section className="card cp-card">
        <h2>About</h2>
        <dl className="cp-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>

      {ss.length > 0 && (
        <section className="card cp-card">
          <h2>{ss.length === 1 ? "Location" : "Locations"}</h2>
          <ul className="cp-list">{ss.map((s) => <li key={s.id}><b>{s.name}</b><span>{[s.ward, s.county].filter(Boolean).join(", ") || "Address not added"}</span></li>)}</ul>
        </section>
      )}

      {o.has_fleet && vs.length > 0 && me.role !== "driver" && (
        <section className="card cp-card">
          <div className="card-head"><h2>Vehicles</h2><span className="spacer" /><Link href="/fleet">Open fleet</Link></div>
          <ul className="cp-list">
            {vs.map((v) => (
              <li key={v.id} className="cp-veh">
                <Plate reg={v.reg_no} size="sm" href={`/fleet/vehicles/${v.id}`} />
                <span>{[v.make, v.model].filter(Boolean).join(" ") || v.kind} · {kg(v.capacity_kg)}{v.driver_name ? ` · ${v.driver_name}` : ""}</span>
                <span className={`fx-state ${v.status}`}>{v.status === "on_trip" ? "On route" : v.status === "maintenance" ? "Maintenance" : "Available"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {me.role === "driver"
        ? <Link className="btn secondary" href="/drive#issue">Tell your manager about a problem</Link>
        : <p className="muted cp-note">Only your organization&apos;s admin can change these details.</p>}
    </div>
  );
}
