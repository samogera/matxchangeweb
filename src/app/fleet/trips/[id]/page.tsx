import RecordActivity from "@/components/RecordActivity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import Status from "@/components/Status";
import Truck from "@/components/Truck";
import TripProgress from "@/components/TripProgress";
import LiveMap, { type MapPlace } from "@/components/LiveMap";
import Kpi from "@/components/Kpi";
import Icon from "@/components/Icon";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

const NEXT: Record<string, [string, string][]> = {
  planned: [["loading", "Start loading"], ["in_transit", "Mark departed"], ["cancelled", "Cancel trip"]],
  loading: [["in_transit", "Mark departed"], ["cancelled", "Cancel trip"]],
  in_transit: [["arrived", "Mark arrived"], ["delivered", "Mark delivered"]],
  arrived: [["delivered", "Mark delivered"]],
};

async function move(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const id = String(f.get("id"));
  return rpc("set_trip_status", { p_trip: id, p_status: f.get("status"), p_note: f.get("note") || null }, "Updated", `/fleet/trips/${id}`);
}
async function note(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const id = String(f.get("id"));
  return rpc("add_trip_note", { p_trip: id, p_kind: f.get("kind"), p_label: f.get("label") }, "Added", `/fleet/trips/${id}`);
}

export default async function TripDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePortal("/fleet");
  const { id } = await params;
  const db = await supabaseServer();
  const { data: t } = await db.from("trips").select("*, vehicles(*), sales_orders(order_no)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: events }, { data: pings }] = await Promise.all([
    db.from("trip_events").select("id, kind, label, at").eq("trip_id", id).order("at"),
    db.from("vehicle_pings").select("lat, lng, speed_kmh, at").eq("trip_id", id).order("at").limit(1000),
  ]);
  const v = t.vehicles as { id: string; reg_no: string; kind: string; capacity_kg: number; driver_name: string | null; driver_phone: string | null; status: string; last_lat: number | null; last_lng: number | null; last_speed_kmh: number | null; last_ping_at: string | null };
  const pct = (100 * Number(t.load_kg)) / Number(v.capacity_kg);
  const route = ((pings ?? []) as { lat: number; lng: number }[]).map((p) => [Number(p.lat), Number(p.lng)] as [number, number]);
  const places: MapPlace[] = [];
  if (t.origin_lat != null) places.push({ lat: Number(t.origin_lat), lng: Number(t.origin_lng), label: t.origin_name, kind: "origin" });
  if (t.destination_lat != null) places.push({ lat: Number(t.destination_lat), lng: Number(t.destination_lng), label: t.destination_name, kind: "destination" });
  const here: [number, number] | null = route.length ? route[route.length - 1] : v.last_lat != null ? [Number(v.last_lat), Number(v.last_lng)] : null;
  const planned: [number, number][] = t.status === "in_transit" && here && t.destination_lat != null ? [here, [Number(t.destination_lat), Number(t.destination_lng)]] : [];
  const minutes = t.departed_at ? Math.round(((t.delivered_at ? Date.parse(t.delivered_at) : Date.now()) - Date.parse(t.departed_at)) / 60000) : null;

  return (
    <>
      <div className="crumbs"><Link href="/fleet/trips">Trips</Link><span>›</span><span>{t.code}</span></div>
      <header className="page-head">
        <div className="titles">
          <div className="title-row">
            <span className="icon-badge"><Icon name="orders" /></span>
            <div>
              <div className="title-row"><h1>{t.origin_name} to {t.destination_name}</h1><Status s={t.status} /></div>
              <p>{t.code} · {v.reg_no} · {t.material_summary ?? "mixed load"}{t.sales_orders ? ` · order ${(t.sales_orders as { order_no: string }).order_no}` : ""}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid">
        <Kpi label="Load" value={kg(t.load_kg)} hint={`${Math.round(pct)}% of ${kg(v.capacity_kg)}`} />
        <Kpi label="Time on the road" value={minutes != null ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : "Not departed"} hint={t.departed_at ? `left ${when(t.departed_at)}` : `planned ${when(t.planned_at)}`} />
        <Kpi label="Expected arrival" value={t.eta ? new Date(t.eta).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }) : "—"} hint={t.eta ? when(t.eta) : "no ETA set"} />
        <Kpi label="Speed" value={v.last_speed_kmh != null ? `${Math.round(Number(v.last_speed_kmh))} km/h` : "—"} hint={`last GPS ${when(v.last_ping_at)}`} />
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Current load</h2><span className="spacer" /><span className="muted">{v.reg_no}</span></div>
          <Truck pct={pct} kind={v.kind} />
          <TripProgress status={t.status} from={t.origin_name} to={t.destination_name} />
          <h2>Route</h2>
          <LiveMap vehicles={[{ id: v.id, reg_no: v.reg_no, status: t.status === "in_transit" ? "in_transit" : v.status, lat: v.last_lat, lng: v.last_lng }]} places={places} route={route} planned={planned} height={380} focusId={v.id} />
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Driver</h2>
          <dl className="facts">
            <dt>Name</dt><dd>{v.driver_name ?? "—"}</dd>
            <dt>Phone</dt><dd>{v.driver_phone ? <a href={`tel:+${v.driver_phone}`}>+{v.driver_phone}</a> : "—"}</dd>
          </dl>
          {NEXT[t.status] && (
            <>
              <h2>Update</h2>
              <div className="row">
                {NEXT[t.status].map(([st, label]) => (
                  <ActionForm key={st} action={move} submit={label} variant={st === "cancelled" ? "danger" : undefined}
                    confirm={st === "cancelled" ? "Cancel this trip?" : undefined}>
                    <input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={st} />
                  </ActionForm>
                ))}
              </div>
            </>
          )}
          <h2>Timeline</h2>
          <ol className="timeline">
            {(events ?? []).map((e: { id: number; kind: string; label: string; at: string }) => (
              <li key={e.id} className={e.kind}><span className="t">{e.label}</span><time>{when(e.at)}</time></li>
            ))}
          </ol>
          <ActionForm action={note} submit="Add to timeline" variant="secondary">
            <input type="hidden" name="id" value={t.id} />
            <select name="kind" aria-label="Type"><option value="note">Note</option><option value="checkpoint">Checkpoint</option><option value="issue">Issue</option></select>
            <input name="label" required placeholder="e.g. Weighbridge at Ruaraka" style={{ flex: 1, minWidth: 180 }} />
          </ActionForm>
        </section>
      </div>
      <RecordActivity id={id} />
    </>
  );
}
