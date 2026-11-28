import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Kpi from "@/components/Kpi";
import Truck from "@/components/Truck";
import TripProgress from "@/components/TripProgress";
import Status from "@/components/Status";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";

export const metadata = { title: "Overview" };

export default async function BuyerHome() {
  const me = await requirePortal("/buyer");
  const db = await supabaseServer();
  const [{ data: trips }, { data: listed }, { data: bids }, { data: invoices }] = await Promise.all([
    db.from("trips").select("id, code, status, origin_name, destination_name, load_kg, material_summary, eta, departed_at, origin_lat, origin_lng, destination_lat, destination_lng, vehicles(id, reg_no, kind, capacity_kg, last_lat, last_lng, driver_name), organizations!trips_org_id_fkey(name)")
      .eq("destination_org_id", me.org_id!).in("status", ["planned", "loading", "in_transit", "arrived"]).order("planned_at"),
    db.from("batches").select("id, weight_kg").eq("status", "listed"),
    db.from("bids").select("id, status").eq("buyer_org_id", me.org_id!).eq("status", "open"),
    db.from("invoices").select("amount_cents, status, sales_orders!inner(buyer_org_id)").eq("sales_orders.buyer_org_id", me.org_id!),
  ]);
  type T = { id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; material_summary: string | null; eta: string | null; departed_at: string | null;
    origin_lat: number | null; origin_lng: number | null; destination_lat: number | null; destination_lng: number | null;
    vehicles: { id: string; reg_no: string; kind: string; capacity_kg: number; last_lat: number | null; last_lng: number | null; driver_name: string | null }; organizations: { name: string } };
  const ts = (trips ?? []) as unknown as T[];
  const lead = ts.find((t) => t.status === "in_transit") ?? ts[0];
  const mv: MapVehicle[] = ts.map((t) => ({ id: t.vehicles.id, reg_no: t.vehicles.reg_no, status: t.status, lat: t.vehicles.last_lat, lng: t.vehicles.last_lng, label: `${t.vehicles.reg_no} from ${t.organizations?.name}` }));
  const places: MapPlace[] = [];
  if (lead?.destination_lat != null) places.push({ lat: Number(lead.destination_lat), lng: Number(lead.destination_lng), label: "Your gate", kind: "destination" });
  ts.forEach((t) => { if (t.origin_lat != null) places.push({ lat: Number(t.origin_lat), lng: Number(t.origin_lng), label: t.origin_name, kind: "origin" }); });
  const unpaid = (invoices ?? []).filter((i: { status: string }) => i.status === "unpaid").reduce((a: number, i: { amount_cents: number }) => a + Number(i.amount_cents), 0);

  return (
    <>
      <Greeting name={me.full_name} description="Material heading to your gate, and what's for sale.">
        <Link className="btn" href="/buyer/market">Browse marketplace</Link>
      </Greeting>
      <div className="grid">
        <Kpi lead label="Inbound now" value={kg(ts.reduce((a, t) => a + Number(t.load_kg), 0))} hint={`${ts.length} trucks`} />
        <Kpi label="For sale" value={kg((listed ?? []).reduce((a: number, b: { weight_kg: number }) => a + Number(b.weight_kg), 0))} hint={`${listed?.length ?? 0} batches listed`} />
        <Kpi label="Your open bids" value={bids?.length ?? 0} />
        <Kpi label="Invoices to pay" value={kes(unpaid)} />
      </div>
      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Live deliveries</h2><span className="spacer" /><Link href="/buyer/orders">Orders</Link></div>
          <LiveMap vehicles={mv} places={places} height={420} />
        </section>
        <section className="card">
          {lead ? (
            <>
              <div className="row"><h2 style={{ margin: 0 }}>{lead.vehicles.reg_no}</h2><span className="spacer" /><Status s={lead.status} /></div>
              <p className="muted" style={{ margin: ".3rem 0 0" }}>{lead.organizations?.name} · {lead.material_summary ?? "load"} · {kg(lead.load_kg)}</p>
              <div style={{ margin: "1rem 0" }}><Truck pct={(100 * Number(lead.load_kg)) / Number(lead.vehicles.capacity_kg)} kind={lead.vehicles.kind} /></div>
              <TripProgress status={lead.status} from={lead.origin_name} to="Your gate" />
              <dl className="facts" style={{ marginTop: "1rem" }}>
                <dt>Driver</dt><dd>{lead.vehicles.driver_name ?? "—"}</dd>
                <dt>Left</dt><dd>{when(lead.departed_at)}</dd>
                <dt>Expected</dt><dd>{when(lead.eta)}</dd>
              </dl>
            </>
          ) : <><h2 style={{ marginTop: 0 }}>No trucks on the way</h2><p className="muted">When a yard sends you a load, you can follow it here live.</p></>}
        </section>
      </div>
      {ts.length > 1 && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>All inbound</h2>
          <div className="cards">
            {ts.map((t) => (
              <div key={t.id} className="tcard">
                <div className="head"><span className="code">{t.code}</span><span className="muted">{t.vehicles.reg_no}</span><span className="spacer" /><Status s={t.status} /></div>
                <TripProgress status={t.status} from={t.origin_name} to="Your gate" />
                <div className="meta"><span>{kg(t.load_kg)}</span><span>{t.material_summary}</span><span>ETA {when(t.eta)}</span></div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
