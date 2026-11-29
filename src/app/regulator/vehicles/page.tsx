import { redirect } from "next/navigation";
import Link from "next/link";
import { requireMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg } from "@/lib/format";
import Plate from "@/components/Plate";
import VehicleDocs from "@/components/fleet/VehicleDocs";
import { docState } from "@/lib/fleet";

export const metadata = { title: "Vehicles & licences" };

type V = { id: string; org_id: string; reg_no: string; kind: string; make: string | null; model: string | null; capacity_kg: number; insurance_expiry: string | null; inspection_expiry: string | null; organizations: { name: string; county: string | null } | null };

// Regulators (county environment offices, NEMA) see every waste vehicle, issue licences and record inspections.
export default async function RegulatorVehicles({ searchParams }: { searchParams: Promise<{ q?: string; v?: string; f?: string }> }) {
  const me = await requireMe();
  if (me.role !== "regulator" && me.role !== "super_admin") redirect("/");
  const { q, v: open, f = "all" } = await searchParams;
  const db = await supabaseServer();
  const [{ data: vehicles }, { data: lic }] = await Promise.all([
    db.from("vehicles").select("id, org_id, reg_no, kind, make, model, capacity_kg, insurance_expiry, inspection_expiry, organizations(name, county)").eq("active", true).order("reg_no").limit(1000),
    db.from("vehicle_documents").select("vehicle_id, kind, expires_on").in("kind", ["county_license", "nema_license"]),
  ]);
  const latest = new Map<string, string | null>();
  for (const d of (lic ?? []) as { vehicle_id: string; kind: string; expires_on: string | null }[]) {
    const k = `${d.vehicle_id}:${d.kind}`;
    if (!latest.has(k) || (d.expires_on ?? "") > (latest.get(k) ?? "")) latest.set(k, d.expires_on);
  }
  const all = (vehicles ?? []) as unknown as V[];
  const state = (x: V) => latest.has(`${x.id}:county_license`) ? docState(latest.get(`${x.id}:county_license`) ?? null).k : "none";
  const list = all.filter((x) => (!q || `${x.reg_no} ${x.organizations?.name}`.toLowerCase().includes(q.toLowerCase())) && (f === "all" || state(x) === f || (f === "bad" && state(x) === "none")));
  const count = (k: string) => all.filter((x) => state(x) === k).length;

  return (
    <>
      <header className="wl-head">
        <div><h1>Vehicles & licences</h1><p className="muted">Every vehicle moving waste on MatXchange. Issue county licences, record inspections and see what&apos;s expired.</p></div>
        <form className="mk-search"><input name="q" defaultValue={q} placeholder="Search plate or company" aria-label="Search vehicles" /></form>
      </header>
      <div className="mo-kpis">
        <div className="mo-kpi"><span>Vehicles</span><b>{all.length}</b><em>{new Set(all.map((x) => x.org_id)).size} companies</em></div>
        <div className="mo-kpi"><span>Licensed</span><b>{count("ok")}</b><em>valid county licence</em></div>
        <div className={`mo-kpi ${count("soon") ? "warn" : ""}`}><span>Expiring in 30 days</span><b>{count("soon")}</b><em>owners are reminded automatically</em></div>
        <div className={`mo-kpi ${count("bad") + count("none") ? "warn" : ""}`}><span>Expired or no licence</span><b>{count("bad") + count("none")}</b><em>should not be moving waste</em></div>
      </div>
      <nav className="seg" aria-label="Filter" style={{ marginBottom: "1rem" }}>
        {[["all", "All"], ["ok", "Licensed"], ["soon", "Expiring"], ["bad", "Expired or none"]].map(([k, l]) => (
          <Link key={k} href={`/regulator/vehicles?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={k === f ? "page" : undefined}>{l}</Link>
        ))}
      </nav>
      <div className="rv-list">
        {list.map((x) => {
          const cl = latest.has(`${x.id}:county_license`) ? docState(latest.get(`${x.id}:county_license`) ?? null) : { k: "bad", label: "No county licence" };
          return (
            <section key={x.id} className="card rv">
              <div className="rv-head">
                <Plate reg={x.reg_no} />
                <div><b>{x.organizations?.name}</b><span className="cell-sub">{[x.make, x.model].filter(Boolean).join(" ") || x.kind} · {kg(x.capacity_kg)} · {x.organizations?.county ?? "County not set"}</span></div>
                <span className={`doc ${cl.k}`}>{cl.label}</span>
                <span className={`doc ${docState(x.insurance_expiry).k}`}>Insurance: {docState(x.insurance_expiry).k === "ok" ? "valid" : docState(x.insurance_expiry).label.toLowerCase()}</span>
                <Link className="btn secondary sm" href={`/regulator/vehicles?v=${open === x.id ? "" : x.id}&f=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`} scroll={false}>{open === x.id ? "Close" : "Documents"}</Link>
              </div>
              {open === x.id && <VehicleDocs orgId={x.org_id} vehicleId={x.id} canEdit={false} regulatorOrg={me.org_id} />}
            </section>
          );
        })}
        {!list.length && <div className="card empty">No vehicles match.</div>}
      </div>
    </>
  );
}
