import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Status from "@/components/Status";
import TripProgress from "@/components/TripProgress";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Trips & tracking" };

type Trip = {
  id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number;
  material_summary: string | null; planned_at: string; departed_at: string | null; vehicle_id: string;
  origin_lat: number | null; origin_lng: number | null; destination_lat: number | null; destination_lng: number | null;
  vehicles: { reg_no: string; driver_name: string | null; capacity_kg: number } | null;
};

const FILTERS: [string, string, string[]][] = [
  ["live", "On the road", ["loading", "in_transit", "arrived"]],
  ["planned", "Planned", ["planned"]],
  ["done", "Delivered", ["delivered"]],
  ["all", "All", ["planned", "loading", "in_transit", "arrived", "delivered", "cancelled"]],
];

async function planTrip(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  let lat: number | null = null, lng: number | null = null, name = String(f.get("destination_name") ?? "");
  const dest = String(f.get("destination_org_id") ?? "");
  if (dest) {
    const { data: s } = await db.from("sites").select("lat, lng").eq("org_id", dest).limit(1).maybeSingle();
    lat = s?.lat ?? null; lng = s?.lng ?? null;
  }
  if (f.get("lat") && f.get("lng")) { lat = Number(f.get("lat")); lng = Number(f.get("lng")); }
  const { data, error } = await db.rpc("create_trip", {
    p: {
      vehicle_id: f.get("vehicle_id"), origin_site_id: f.get("origin_site_id") || null, destination_org_id: dest || null,
      destination_name: name, destination_lat: lat, destination_lng: lng, load_kg: Number(f.get("load_kg") || 0),
      material_summary: f.get("material_summary") || null, eta: f.get("eta") ? new Date(String(f.get("eta"))).toISOString() : null,
    },
  });
  if (error) return { error: error.message };
  redirect(`/fleet/trips/${data}`);
}

export default async function Trips({ searchParams }: { searchParams: Promise<{ s?: string; t?: string }> }) {
  const me = await requirePortal("/fleet");
  const { s = "live", t } = await searchParams;
  const db = await supabaseServer();
  const filter = FILTERS.find((x) => x[0] === s) ?? FILTERS[0];
  const [{ data: trips }, { data: counts }, { data: vehicles }, { data: sites }, { data: recyclers }] = await Promise.all([
    db.from("trips").select("*, vehicles(reg_no, driver_name, capacity_kg)").eq("org_id", me.org_id!)
      .in("status", filter[2]).order("planned_at", { ascending: false }).limit(60),
    db.from("trips").select("status").eq("org_id", me.org_id!),
    db.from("vehicles").select("id, reg_no, status, last_lat, last_lng, capacity_kg, driver_name").eq("org_id", me.org_id!).eq("active", true),
    db.from("sites").select("id, name").eq("org_id", me.org_id!).eq("active", true),
    db.from("organizations").select("id, name").in("kind", ["recycler", "aggregator"]).neq("id", me.org_id!).order("name"),
  ]);
  const list = (trips ?? []) as Trip[];
  const n = (statuses: string[]) => (counts ?? []).filter((c: { status: string }) => statuses.includes(c.status)).length;
  const sel = list.find((x) => x.id === t) ?? list[0];
  const vs = (vehicles ?? []) as { id: string; reg_no: string; status: string; last_lat: number | null; last_lng: number | null; capacity_kg: number; driver_name: string | null }[];
  const mapVehicles: MapVehicle[] = vs.map((v) => ({ id: v.id, reg_no: v.reg_no, status: v.status, lat: v.last_lat, lng: v.last_lng, label: `${v.reg_no}${v.driver_name ? ` · ${v.driver_name}` : ""}` }));
  const places: MapPlace[] = [];
  if (sel?.origin_lat != null && sel.origin_lng != null) places.push({ lat: Number(sel.origin_lat), lng: Number(sel.origin_lng), label: sel.origin_name, kind: "origin" });
  if (sel?.destination_lat != null && sel.destination_lng != null) places.push({ lat: Number(sel.destination_lat), lng: Number(sel.destination_lng), label: sel.destination_name, kind: "destination" });
  const { data: pings } = sel
    ? await db.from("vehicle_pings").select("lat, lng").eq("trip_id", sel.id).order("at").limit(500)
    : { data: [] };
  const route = ((pings ?? []) as { lat: number; lng: number }[]).map((p) => [Number(p.lat), Number(p.lng)] as [number, number]);
  const selV = vs.find((v) => v.id === sel?.vehicle_id);
  const here: [number, number] | null = route.length ? route[route.length - 1] : selV?.last_lat != null ? [Number(selV.last_lat), Number(selV.last_lng)] : null;
  const planned: [number, number][] = sel && ["in_transit", "loading"].includes(sel.status) && here && sel.destination_lat != null
    ? [here, [Number(sel.destination_lat), Number(sel.destination_lng)]] : [];

  return (
    <>
      <PageHeader title="Trips & tracking" description="Every load on the move, from your yard to the recycler's gate.">
        <Link className="btn secondary" href="/fleet">Fleet</Link>
        <a className="btn" href="#new">Plan a trip</a>
      </PageHeader>

      <nav className="seg" aria-label="Filter trips">
        {FILTERS.map(([key, label, st]) => (
          <Link key={key} href={`/fleet/trips?s=${key}`} aria-current={key === filter[0] ? "page" : undefined}>
            {label}<span className="n">{n(st)}</span>
          </Link>
        ))}
      </nav>

      <div className="track-layout">
        <div className="cards">
          {list.map((x) => (
            <Link key={x.id} className="tcard" href={`/fleet/trips?s=${filter[0]}&t=${x.id}`} aria-current={x.id === sel?.id ? "true" : undefined}>
              <div className="head">
                <span className="code">{x.code}</span><span className="spacer" /><Status s={x.status} />
              </div>
              <TripProgress status={x.status} from={x.origin_name} to={x.destination_name} />
              <div className="meta">
                <span>{x.vehicles?.reg_no}</span>
                <span>{kg(x.load_kg)}{x.vehicles ? ` · ${Math.round((100 * Number(x.load_kg)) / Number(x.vehicles.capacity_kg))}% full` : ""}</span>
                <span>{x.departed_at ? `left ${when(x.departed_at)}` : `planned ${when(x.planned_at)}`}</span>
              </div>
            </Link>
          ))}
          {!list.length && <div className="card empty">No trips here yet.</div>}
        </div>

        <div className="sticky">
          <section className="card">
            {sel ? (
              <div className="row" style={{ marginBottom: ".9rem" }}>
                <div>
                  <div className="cell-main" style={{ fontSize: "var(--step-1)" }}>{sel.code} <Status s={sel.status} /></div>
                  <div className="cell-sub">{sel.vehicles?.reg_no} · {sel.vehicles?.driver_name ?? "no driver"} · {sel.material_summary ?? "mixed load"}</div>
                </div>
                <span className="spacer" />
                <Link className="btn secondary" href={`/fleet/trips/${sel.id}`}>Open trip</Link>
              </div>
            ) : <h2 style={{ marginTop: 0 }}>Live map</h2>}
            <LiveMap vehicles={mapVehicles} places={places} route={route} planned={planned} height={520} focusId={sel?.vehicle_id} />
            <p className="muted" style={{ margin: ".6rem 0 0", fontSize: "var(--step--1)" }}>
              Trucks move on the map as drivers share GPS from the driver app.
            </p>
          </section>
        </div>
      </div>

      <section className="card" id="new" style={{ marginTop: "1rem" }}>
        <h2 style={{ marginTop: 0 }}>Plan a trip</h2>
        <ActionForm action={planTrip} submit="Plan trip" className="grid-form">
          <label>Vehicle
            <select name="vehicle_id" required defaultValue="">
              <option value="" disabled>Choose…</option>
              {vs.filter((v) => v.status !== "maintenance").map((v) => (
                <option key={v.id} value={v.id}>{v.reg_no} ({kg(v.capacity_kg)}){v.status === "on_trip" ? " · on a trip" : ""}</option>
              ))}
            </select>
          </label>
          <label>From
            <select name="origin_site_id">{(sites ?? []).map((x: { id: string; name: string }) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </label>
          <label>To (recycler on MatXchange)
            <select name="destination_org_id" defaultValue="">
              <option value="">Other, type below</option>
              {(recyclers ?? []).map((r: { id: string; name: string }) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <label>Or destination name<input name="destination_name" placeholder="e.g. Mr Green Africa, Ruaraka" /></label>
          <label>Load (kg)<input name="load_kg" inputMode="decimal" placeholder="2400" /></label>
          <label>Material<input name="material_summary" placeholder="PET bales" /></label>
          <label>Expected arrival<input name="eta" type="datetime-local" /></label>
          <label>Destination latitude (optional)<input name="lat" inputMode="decimal" placeholder="-1.2203" /></label>
          <label>Destination longitude (optional)<input name="lng" inputMode="decimal" placeholder="36.8890" /></label>
        </ActionForm>
      </section>
    </>
  );
}
