import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Truck from "@/components/Truck";
import Plate from "@/components/Plate";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";

export const metadata = { title: "Live fleet" };

type T = {
  id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; material_summary: string | null;
  departed_at: string | null; planned_at: string; eta: string | null; delivered_at: string | null; vehicle_id: string;
  origin_lat: number | null; origin_lng: number | null; destination_lat: number | null; destination_lng: number | null;
  organizations: { name: string } | null; vehicles: { reg_no: string; driver_name: string | null; driver_phone: string | null; capacity_kg: number; last_lat: number | null; last_lng: number | null } | null;
};
const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};
const STEP: Record<string, number> = { planned: 5, loading: 15, in_transit: 55, arrived: 90, delivered: 100, cancelled: 0 };
const LABEL: Record<string, string> = { planned: "Planned", loading: "Loading", in_transit: "In transit", arrived: "Arrived", delivered: "Delivered", cancelled: "Cancelled" };

export default async function AdminFleet({ searchParams }: { searchParams: Promise<{ v?: string; t?: string }> }) {
  await requirePortal("/admin");
  const { v = "live", t } = await searchParams;
  const db = await supabaseServer();
  const statuses = v === "done" ? ["delivered"] : ["planned", "loading", "in_transit", "arrived"];
  const [{ data: vehicles }, { data: trips }, { count: delivered }] = await Promise.all([
    db.from("vehicles").select("id, reg_no, kind, make_model, status, capacity_kg, last_lat, last_lng, last_ping_at, last_speed_kmh, driver_name, driver_phone, organizations(name, county)").eq("active", true).order("status"),
    db.from("trips").select("*, organizations!trips_org_id_fkey(name), vehicles(reg_no, driver_name, driver_phone, capacity_kg, last_lat, last_lng)")
      .in("status", statuses).order(v === "done" ? "delivered_at" : "planned_at", { ascending: false }).limit(60),
    db.from("trips").select("id", { count: "exact", head: true }).eq("status", "delivered"),
  ]);
  const { data: running } = await db.from("trips").select("id, code, vehicle_id, status, load_kg, destination_name, origin_name").in("status", ["loading", "in_transit", "arrived"]);
  type R = { id: string; code: string; vehicle_id: string; status: string; load_kg: number; destination_name: string; origin_name: string };
  const runBy = new Map(((running ?? []) as R[]).map((r) => [r.vehicle_id, r] as const));
  type V = { id: string; reg_no: string; kind: string; make_model: string | null; status: string; capacity_kg: number; last_lat: number | null; last_lng: number | null; last_ping_at: string | null; last_speed_kmh: number | null; driver_name: string | null; driver_phone: string | null; organizations: { name: string; county: string | null } };
  const fresh = (t: string | null) => !!t && Date.parse(t) > Date.now() - 15 * 60000;
  const vs = (vehicles ?? []) as unknown as V[];
  const ts = (trips ?? []) as unknown as T[];
  const sel = ts.find((x) => x.id === t) ?? ts[0];
  const mv: MapVehicle[] = vs.map((x) => ({ id: x.id, reg_no: x.reg_no, status: x.status, lat: x.last_lat, lng: x.last_lng, kind: x.kind, label: `${x.reg_no} · ${x.organizations?.name}` }));
  const { data: pings } = sel ? await db.from("vehicle_pings").select("lat, lng").eq("trip_id", sel.id).order("at").limit(800) : { data: [] };
  const route = ((pings ?? []) as { lat: number; lng: number }[]).map((p) => [Number(p.lat), Number(p.lng)] as [number, number]);
  const places: MapPlace[] = [];
  const o: [number, number] | null = sel?.origin_lat != null ? [Number(sel.origin_lat), Number(sel.origin_lng)] : null;
  const d: [number, number] | null = sel?.destination_lat != null ? [Number(sel.destination_lat), Number(sel.destination_lng)] : null;
  if (o) places.push({ lat: o[0], lng: o[1], label: sel!.origin_name, kind: "origin" });
  if (d) places.push({ lat: d[0], lng: d[1], label: sel!.destination_name, kind: "destination" });
  const here: [number, number] | null = route.length ? route[route.length - 1] : sel?.vehicles?.last_lat != null ? [Number(sel.vehicles.last_lat), Number(sel.vehicles.last_lng)] : o;
  const planned: [number, number][] = here && d && sel?.status !== "delivered" ? [here, d] : [];
  const total = o && d ? km(o, d) : null;
  const left = here && d ? km(here, d) : null;
  const pct = (x: T) => {
    if (x.status !== "in_transit") return STEP[x.status] ?? 0;
    const oo = x.origin_lat != null ? [Number(x.origin_lat), Number(x.origin_lng)] as [number, number] : null;
    const dd = x.destination_lat != null ? [Number(x.destination_lat), Number(x.destination_lng)] as [number, number] : null;
    const hh = x.vehicles?.last_lat != null ? [Number(x.vehicles.last_lat), Number(x.vehicles.last_lng)] as [number, number] : null;
    if (!oo || !dd || !hh) return 55;
    return Math.max(20, Math.min(88, 100 * (1 - km(hh, dd) / Math.max(0.1, km(oo, dd)))));
  };

  return (
    <>
      <PageHeader title="Live fleet" description="Every truck on MatXchange, from yard to recycler, updating as drivers share GPS." />
      <div className="grid">
        <Kpi lead label="Vehicles" value={vs.length} hint={`${kg(vs.reduce((a, x) => a + Number(x.capacity_kg), 0))} capacity`} />
        <Kpi label="On the road" value={vs.filter((x) => x.status === "on_trip").length} />
        <Kpi label="Load moving" value={kg([...runBy.values()].filter((x) => x.status === "in_transit").reduce((a, x) => a + Number(x.load_kg), 0))} />
        <Kpi label="Reporting GPS" value={vs.filter((x) => x.last_ping_at && Date.parse(x.last_ping_at) > Date.now() - 15 * 60000).length} hint="in the last 15 minutes" />
      </div>

      <div className="track">
        <aside className="track-side">
          <div className="track-head"><h2>Shipments</h2><span className="pill">{ts.length}</span></div>
          <nav className="track-tabs" aria-label="Show">
            <Link href="/admin/fleet?v=live" aria-current={v !== "done" ? "page" : undefined}>On the way</Link>
            <Link href="/admin/fleet?v=done" aria-current={v === "done" ? "page" : undefined}>Delivered{delivered ? ` · ${delivered}` : ""}</Link>
          </nav>
          <ul className="track-list">
            {ts.map((x) => {
              const open = x.id === sel?.id;
              return (
                <li key={x.id} className={open ? "open" : ""}>
                  <Link href={`/admin/fleet?v=${v}&t=${x.id}`} scroll={false} className="tk">
                    <div className="tk-row"><b>{x.origin_name} → {x.destination_name}</b><span className={`tk-badge ${x.status}`}>{LABEL[x.status]}</span></div>
                    <div className="tk-sub">{x.code} · {x.vehicles?.reg_no} · {x.organizations?.name}</div>
                    {open && (
                      <>
                        {x.vehicles && <div className="tk-truck"><Truck pct={(100 * Number(x.load_kg)) / Number(x.vehicles.capacity_kg)} kind={vs.find((y) => y.id === x.vehicle_id)?.kind} label={`${x.vehicles.reg_no} load`} /></div>}
                        <div className="tk-bar"><span style={{ width: `${pct(x)}%` }} /></div>
                        <dl className="tk-facts">
                          <div><dt>Departed</dt><dd>{x.departed_at ? when(x.departed_at) : "Not yet"}</dd></div>
                          <div><dt>Distance</dt><dd>{total != null ? `${total.toFixed(1)} km` : "—"}</dd></div>
                          <div><dt>Load</dt><dd>{kg(x.load_kg)}</dd></div>
                          <div><dt>{x.status === "delivered" ? "Delivered" : "ETA"}</dt><dd>{x.status === "delivered" ? when(x.delivered_at) : x.eta ? when(x.eta) : left != null ? `${left.toFixed(1)} km to go` : "—"}</dd></div>
                        </dl>
                        <div className="tk-driver">
                          <span className="avatar sm" aria-hidden="true">{(x.vehicles?.driver_name ?? "D").slice(0, 1)}</span>
                          <div><span className="cell-sub">Driver</span><b>{x.vehicles?.driver_name ?? "Not assigned"}</b></div>
                        </div>
                      </>
                    )}
                  </Link>
                  {open && x.vehicles?.driver_phone && (
                    <div className="tk-actions">
                      <a href={`tel:+${x.vehicles.driver_phone}`} aria-label="Call driver"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a>
                      <a href={`sms:+${x.vehicles.driver_phone}`} aria-label="Text driver"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z" /></svg></a>
                    </div>
                  )}
                </li>
              );
            })}
            {!ts.length && <li className="track-empty">{v === "done" ? "No deliveries yet." : "No trucks on the road right now. Trips planned by yards appear here."}</li>}
          </ul>
        </aside>
        <div className="track-map">
          <LiveMap vehicles={mv} places={places} route={route} planned={planned} focusId={sel?.vehicle_id} height="100%" flush />
          {sel && (
            <div className="track-card">
              <div><span>Shipment</span><b>{sel.code}</b></div>
              <div><span>From</span><b>{sel.origin_name}</b></div>
              <div><span>To</span><b>{sel.destination_name}</b></div>
              <div><span>Material</span><b>{sel.material_summary ?? "Mixed"}</b></div>
              <div><span>Left to go</span><b>{left != null && sel.status !== "delivered" ? `${left.toFixed(1)} km` : "—"}</b></div>
              <span className={`tk-badge ${sel.status}`}>{LABEL[sel.status]}</span>
            </div>
          )}
        </div>
      </div>

      <div className="card-head" style={{ margin: "1.6rem 0 .8rem" }}><h2>Every vehicle on the platform</h2><span className="spacer" /><span className="muted">{vs.length} active</span></div>
      <div className="fleet-grid">
        {vs.map((x) => {
          const r = runBy.get(x.id);
          const load = r ? (100 * Number(r.load_kg)) / Number(x.capacity_kg) : 0;
          return (
            <article key={x.id} className={`fv ${x.status}`}>
              <header>
                <div><Plate reg={x.reg_no} size="sm" /><span className="cell-sub">{x.make_model ?? x.kind} · {kg(x.capacity_kg)} max</span></div>
                <span className={`fv-state ${x.status}`}>{x.status === "on_trip" ? "On route" : x.status === "maintenance" ? "Maintenance" : "Available"}</span>
              </header>
              <Truck pct={load} kind={x.kind} label={`${x.reg_no} ${Math.round(load)}% loaded`} />
              <dl>
                <div><dt>Owner</dt><dd>{x.organizations?.name}{x.organizations?.county ? `, ${x.organizations.county}` : ""}</dd></div>
                <div><dt>Driver</dt><dd>{x.driver_name ?? "Not assigned"}{x.driver_phone ? <> · <a href={`tel:+${x.driver_phone}`}>{x.driver_phone}</a></> : null}</dd></div>
                <div><dt>Now</dt><dd>{r ? <Link href={`/admin/fleet?t=${r.id}`} scroll={false}>{r.code}: {r.origin_name} → {r.destination_name}</Link> : x.status === "maintenance" ? "Off the road" : "Parked, no trip"}</dd></div>
                <div><dt>Load</dt><dd>{r ? `${kg(r.load_kg)} (${Math.round(load)}%)` : "Empty"}</dd></div>
                <div><dt>Speed</dt><dd>{x.status === "on_trip" && fresh(x.last_ping_at) && x.last_speed_kmh != null ? `${Math.round(Number(x.last_speed_kmh))} km/h` : "—"}</dd></div>
                <div><dt>Last GPS</dt><dd>{x.last_ping_at ? <>{when(x.last_ping_at)}{x.last_lat != null && <span className="mono"> · {Number(x.last_lat).toFixed(4)}, {Number(x.last_lng).toFixed(4)}</span>}</> : "Never"}{x.status === "on_trip" && !fresh(x.last_ping_at) ? <span className="pill bad" style={{ marginLeft: ".4rem" }}>quiet</span> : null}</dd></div>
              </dl>
            </article>
          );
        })}
        {!vs.length && <div className="card empty">No vehicles on the platform yet.</div>}
      </div>
    </>
  );
}
