import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Status from "@/components/Status";
import LiveMap, { type MapVehicle } from "@/components/LiveMap";

export const metadata = { title: "Live fleet" };

export default async function AdminFleet() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const [{ data: vehicles }, { data: trips }] = await Promise.all([
    db.from("vehicles").select("id, reg_no, kind, status, capacity_kg, last_lat, last_lng, last_ping_at, driver_name, organizations(name)").eq("active", true),
    db.from("trips").select("id, code, status, origin_name, destination_name, load_kg, departed_at, organizations(name), vehicles(reg_no)").in("status", ["loading", "in_transit", "arrived"]).order("departed_at", { ascending: false }),
  ]);
  type V = { id: string; reg_no: string; status: string; capacity_kg: number; last_lat: number | null; last_lng: number | null; last_ping_at: string | null; driver_name: string | null; organizations: { name: string } };
  const vs = (vehicles ?? []) as unknown as V[];
  const mv: MapVehicle[] = vs.map((v) => ({ id: v.id, reg_no: v.reg_no, status: v.status, lat: v.last_lat, lng: v.last_lng, label: `${v.reg_no} · ${v.organizations?.name}` }));
  const ts = (trips ?? []) as unknown as { id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; departed_at: string | null; organizations: { name: string }; vehicles: { reg_no: string } }[];

  return (
    <>
      <PageHeader title="Live fleet" description="Every truck on MatXchange, updating as drivers share GPS." />
      <div className="grid">
        <Kpi lead label="Vehicles" value={vs.length} hint={`${kg(vs.reduce((a, v) => a + Number(v.capacity_kg), 0))} capacity`} />
        <Kpi label="On the road" value={ts.length} />
        <Kpi label="Load moving" value={kg(ts.reduce((a, t) => a + Number(t.load_kg), 0))} />
        <Kpi label="Reporting GPS" value={vs.filter((v) => v.last_ping_at && Date.parse(v.last_ping_at) > Date.now() - 15 * 60000).length} hint="in the last 15 minutes" />
      </div>
      <section className="card"><LiveMap vehicles={mv} height={540} /></section>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Trips on the road</h2>
        <div className="scroll"><table>
          <thead><tr><th>Trip</th><th>Operator</th><th>Route</th><th className="num">Load</th><th>Status</th><th>Departed</th></tr></thead>
          <tbody>
            {ts.map((t) => <tr key={t.id}><td><div className="cell-main">{t.code}</div><div className="cell-sub">{t.vehicles?.reg_no}</div></td><td>{t.organizations?.name}</td><td>{t.origin_name} → {t.destination_name}</td><td className="num">{kg(t.load_kg)}</td><td><Status s={t.status} /></td><td className="cell-sub">{when(t.departed_at)}</td></tr>)}
            {!ts.length && <tr><td colSpan={6} className="empty">No trucks on the road right now.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
