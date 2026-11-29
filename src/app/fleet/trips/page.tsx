import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import Status from "@/components/Status";
import Truck from "@/components/Truck";
import Plate from "@/components/Plate";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Trips & tracking" };

type Trip = {
  id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number;
  material_summary: string | null; planned_at: string; departed_at: string | null; vehicle_id: string;
  origin_lat: number | null; origin_lng: number | null; destination_lat: number | null; destination_lng: number | null;
  eta: string | null; arrived_at: string | null; delivered_at: string | null; revenue_cents: number | null;
  vehicles: { reg_no: string; driver_name: string | null; capacity_kg: number; kind: string } | null;
};
type Veh = {
  id: string; reg_no: string; kind: string; status: string; last_lat: number | null; last_lng: number | null; last_speed_kmh: number | null; last_ping_at: string | null;
  capacity_kg: number; driver_name: string | null; driver_phone: string | null; make: string | null; model: string | null;
  fuel_level_pct: number | null; fuel_tank_l: number | null; fuel_level_at: string | null; tracking_mode: string;
};
const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h)) * 1.25; // roads run about a quarter longer than a straight line
};
const MODE: Record<string, string> = { manual: "Updated by hand", driver_app: "Driver app GPS", gps_device: "GPS tracker" };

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
  // Stop before a truck goes out with something expired: fines and impounding cost more than the load.
  const { data: v } = await db.from("vehicles").select("reg_no, insurance_expiry, inspection_expiry, driver_id, drivers(full_name, licence_expiry)").eq("id", String(f.get("vehicle_id"))).maybeSingle();
  const { data: docs } = await db.from("vehicle_documents").select("kind, expires_on").eq("vehicle_id", String(f.get("vehicle_id"))).not("expires_on", "is", null);
  const today = new Date().toISOString().slice(0, 10);
  const latest = new Map<string, string>();
  for (const d of (docs ?? []) as { kind: string; expires_on: string }[]) if (!latest.has(d.kind) || d.expires_on > latest.get(d.kind)!) latest.set(d.kind, d.expires_on);
  const drv = v?.drivers as unknown as { full_name: string; licence_expiry: string | null } | null;
  const problems = [
    v?.insurance_expiry && v.insurance_expiry < today ? "insurance" : null,
    v?.inspection_expiry && v.inspection_expiry < today ? "inspection" : null,
    latest.get("county_license") && latest.get("county_license")! < today ? "county waste licence" : null,
    latest.get("nema_license") && latest.get("nema_license")! < today ? "NEMA licence" : null,
    drv?.licence_expiry && drv.licence_expiry < today ? `${drv.full_name}'s driving licence` : null,
  ].filter(Boolean);
  if (problems.length && f.get("override") !== "on") {
    return { error: `${v?.reg_no ?? "This vehicle"} has an expired ${problems.join(", ")}. Driving like this risks fines and an impounded truck. Renew first, or tick "Plan anyway" to continue.` };
  }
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
  const month = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: trips }, { data: counts }, { data: vehicles }, { data: sites }, { data: recyclers }, { data: recent }] = await Promise.all([
    db.from("trips").select("*, vehicles(reg_no, driver_name, capacity_kg, kind)").eq("org_id", me.org_id!)
      .in("status", filter[2]).order("planned_at", { ascending: false }).limit(60),
    db.from("trips").select("status").eq("org_id", me.org_id!),
    db.from("vehicles").select("id, reg_no, kind, status, last_lat, last_lng, last_speed_kmh, last_ping_at, capacity_kg, driver_name, driver_phone, make, model, fuel_level_pct, fuel_tank_l, fuel_level_at, tracking_mode").eq("org_id", me.org_id!).eq("active", true),
    db.from("sites").select("id, name").eq("org_id", me.org_id!).eq("active", true),
    db.from("organizations").select("id, name").in("kind", ["recycler", "aggregator"]).neq("id", me.org_id!).order("name"),
    db.from("trips").select("status, eta, delivered_at, planned_at, revenue_cents, load_kg").eq("org_id", me.org_id!).gte("planned_at", month),
  ]);
  const list = (trips ?? []) as Trip[];
  const n = (statuses: string[]) => (counts ?? []).filter((c: { status: string }) => statuses.includes(c.status)).length;
  const sel = list.find((x) => x.id === t) ?? list[0];
  const vs = (vehicles ?? []) as Veh[];
  const v = vs.find((x) => x.id === sel?.vehicle_id);
  const mapVehicles: MapVehicle[] = vs.map((x) => ({ id: x.id, reg_no: x.reg_no, status: x.status, lat: x.last_lat, lng: x.last_lng, kind: x.kind, label: `${x.reg_no}${x.driver_name ? ` · ${x.driver_name}` : ""}` }));
  const places: MapPlace[] = [];
  if (sel?.origin_lat != null && sel.origin_lng != null) places.push({ lat: Number(sel.origin_lat), lng: Number(sel.origin_lng), label: sel.origin_name, kind: "origin" });
  if (sel?.destination_lat != null && sel.destination_lng != null) places.push({ lat: Number(sel.destination_lat), lng: Number(sel.destination_lng), label: sel.destination_name, kind: "destination" });
  const { data: pings } = sel ? await db.from("vehicle_pings").select("lat, lng").eq("trip_id", sel.id).order("at").limit(500) : { data: [] };
  const route = ((pings ?? []) as { lat: number; lng: number }[]).map((p) => [Number(p.lat), Number(p.lng)] as [number, number]);
  const o: [number, number] | null = sel?.origin_lat != null ? [Number(sel.origin_lat), Number(sel.origin_lng)] : null;
  const d: [number, number] | null = sel?.destination_lat != null ? [Number(sel.destination_lat), Number(sel.destination_lng)] : null;
  const here: [number, number] | null = route.length ? route[route.length - 1] : v?.last_lat != null ? [Number(v.last_lat), Number(v.last_lng)] : o;
  const planned: [number, number][] = sel && ["in_transit", "loading"].includes(sel.status) && here && d ? [here, d] : [];
  const total = o && d ? km(o, d) : null;
  const left = sel?.status === "delivered" || sel?.status === "arrived" ? 0 : here && d ? km(here, d) : total;
  const progress = total && left != null ? Math.max(sel?.status === "planned" ? 0 : 4, Math.min(100, 100 * (1 - left / total))) : 0;
  const mins = sel?.eta ? Math.round((Date.parse(sel.eta) - Date.now()) / 60000) : left != null ? Math.round((left / 32) * 60) : null;
  const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
  const loadPct = sel && v ? Math.min(100, (100 * Number(sel.load_kg)) / Number(v.capacity_kg)) : 0;

  const rs = (recent ?? []) as { status: string; eta: string | null; delivered_at: string | null; planned_at: string; revenue_cents: number | null; load_kg: number }[];
  const done = rs.filter((x) => x.status === "delivered");
  const onTime = done.filter((x) => !x.eta || (x.delivered_at && Date.parse(x.delivered_at) <= Date.parse(x.eta) + 30 * 60000));
  const perf = done.length ? Math.round((100 * onTime.length) / done.length) : null;
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10));
  const perDay = days.map((day) => rs.filter((x) => x.planned_at.slice(0, 10) === day).length);
  const revDays = days.map((day) => rs.filter((x) => (x.delivered_at ?? x.planned_at).slice(0, 10) === day).reduce((a, x) => a + Number(x.revenue_cents ?? 0), 0));
  const revTotal = revDays.reduce((a, b) => a + b, 0);
  const revPeak = Math.max(1, ...revDays);
  const revPts = revDays.map((r, i) => [8 + i * (284 / 13), 92 - (r / revPeak) * 74] as [number, number]);
  const revPath = revPts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const fuel = v?.fuel_level_pct != null ? Number(v.fuel_level_pct) : null;
  const ksh = (c: number) => `KES ${Math.round(c / 100).toLocaleString("en-KE")}`;
  const gauge = (pct: number) => { const a = Math.PI * (1 - pct / 100); return `M20,90 A70,70 0 0 1 ${(90 + 70 * Math.cos(a)).toFixed(1)},${(90 - 70 * Math.sin(a)).toFixed(1)}`; };

  return (
    <>
      <header className="tp-head">
        <div><h1>Trips & tracking</h1><p className="muted">Every load on the move, from your yard to the recycler&apos;s gate.</p></div>
        <Link className="btn secondary" href="/fleet">Fleet</Link>
        <a className="btn" href="#new">Plan a trip</a>
      </header>

      {sel && v ? (
        <section className="tp-hero">
          <div className="tp-left">
            <div className="tp-card">
              <div className="tp-row"><b className="tp-code">{sel.code}</b><Status s={sel.status} /></div>
              <div className="tp-stats">
                <span>{left != null ? `${left.toFixed(1)} km` : "—"}</span>
                <span>{mins != null && sel.status !== "delivered" ? (mins > 0 ? hm(mins) : "due now") : sel.status === "delivered" ? "delivered" : "—"}</span>
                <span>{sel.eta ? new Date(sel.eta).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }) : sel.delivered_at ? new Date(sel.delivered_at).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }) : ""}</span>
              </div>
              <div className="tp-prog"><span style={{ width: `${progress}%` }} /><i style={{ left: `${progress}%` }} aria-hidden="true" /></div>
              <ol className="tp-route"><li>{sel.origin_name}</li><li>{sel.destination_name}</li></ol>
              <p className="tp-mode">{MODE[v.tracking_mode] ?? "Updated by hand"}{v.last_ping_at ? ` · last seen ${when(v.last_ping_at)}` : ""}</p>
            </div>
            <div className="tp-card">
              <div className="tp-row"><span className="tp-k">On-time deliveries</span><span className="muted tp-small">last 30 days</span></div>
              <div className="tp-perf">
                <svg viewBox="0 0 168 36" aria-hidden="true">{perDay.map((c, i) => <rect key={i} x={i * 12} y={36 - Math.max(3, (c / Math.max(1, ...perDay)) * 34)} width="7" height={Math.max(3, (c / Math.max(1, ...perDay)) * 34)} rx="2" className={i === 13 ? "on" : ""} />)}</svg>
                <b>{perf == null ? "—" : `${perf}%`}</b>
              </div>
            </div>
            <div className="tp-card tp-driver">
              <span className="avatar">{(v.driver_name ?? "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
              <div><b>{v.driver_name ?? "No driver"}</b><span className="tp-small muted">Driver</span></div>
              {v.driver_phone && <a className="fx-round sm" href={`tel:+${v.driver_phone}`} aria-label="Call the driver"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a>}
              {v.driver_phone && <a className="fx-round sm" href={`sms:+${v.driver_phone}`} aria-label="Text the driver"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z" /></svg></a>}
            </div>
          </div>

          <div className="tph-truck">
            <Plate reg={v.reg_no} />
            <Truck pct={loadPct} kind={v.kind} label={`${v.reg_no} ${Math.round(loadPct)}% loaded`} />
            <p>{[v.make, v.model].filter(Boolean).join(" ") || v.kind} · {kg(sel.load_kg)} of {kg(v.capacity_kg)} · {sel.material_summary ?? "mixed load"}</p>
          </div>

          <div className="tp-right">
            <div className="tp-duo">
              <div className="tp-fuel" style={{ ["--lvl" as string]: `${fuel ?? 0}%` }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M8 7h4" /></svg>
                <b>{fuel != null && v.fuel_tank_l ? `${Math.round((fuel / 100) * Number(v.fuel_tank_l))}/${Math.round(Number(v.fuel_tank_l))} L` : "—"}</b>
                <span>{fuel != null ? `${Math.round(fuel)}% fuel${v.fuel_level_at ? `, ${when(v.fuel_level_at)}` : ""}` : "Log fuel on the vehicle page"}</span>
              </div>
              <div className="tp-card tp-gauge">
                <span className="tp-k">Load</span>
                <svg viewBox="0 0 180 100" aria-hidden="true">
                  <path d="M20,90 A70,70 0 0 1 160,90" className="track" />
                  {loadPct > 0 && <path d={gauge(loadPct)} className="val" />}
                </svg>
                <b>{Math.round(loadPct)}%</b>
                <span className="tp-small muted">{kg(sel.load_kg)} on board</span>
              </div>
            </div>
            <div className="tp-card tp-rev">
              <div className="tp-row"><span className="tp-k">Trip revenue</span><span className="tp-small muted">last 14 days</span></div>
              <div className="tp-row"><b className="tp-big">{ksh(revTotal)}</b>{sel.revenue_cents ? <span className="tp-tag">{sel.code}: {ksh(Number(sel.revenue_cents))}</span> : null}</div>
              <svg viewBox="0 0 300 100" aria-hidden="true">
                <defs><linearGradient id="tprg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c98a4f" stopOpacity=".35" /><stop offset="1" stopColor="#c98a4f" stopOpacity="0" /></linearGradient></defs>
                <path d={`${revPath} L292,100 L8,100Z`} fill="url(#tprg)" />
                <path d={revPath} fill="none" stroke="#9a5418" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                {revPts.map(([x, y], i) => revDays[i] > 0 && i % 3 === 1 ? <circle key={i} cx={x} cy={y} r="3.5" fill="#fff" stroke="#9a5418" strokeWidth="2" /> : null)}
              </svg>
            </div>
          </div>
        </section>
      ) : null}

      <div className="tp-strip" role="list" aria-label="Trips">
        {list.map((x) => (
          <Link key={x.id} role="listitem" href={`/fleet/trips?s=${filter[0]}&t=${x.id}`} scroll={false} className="tp-chip" aria-current={x.id === sel?.id ? "true" : undefined}>
            <div><b>{x.code}</b><span>{x.material_summary ?? "Load"} {kg(x.load_kg)}</span></div>
            <div className="tp-mini"><Truck pct={x.vehicles ? (100 * Number(x.load_kg)) / Number(x.vehicles.capacity_kg) : 0} kind={x.vehicles?.kind} bare /></div>
          </Link>
        ))}
        {!list.length && <div className="card empty" style={{ width: "100%" }}>No trips here yet. Plan one below.</div>}
      </div>

      <div className="tp-bottom">
        <section className="card tp-map">
          <div className="card-head"><h2>Live map</h2><span className="spacer" />{sel && <Link href={`/fleet/trips/${sel.id}`}>Open trip</Link>}</div>
          <LiveMap vehicles={mapVehicles} places={places} route={route} planned={planned} height={440} focusId={sel?.vehicle_id} />
        </section>
        <section className="card tp-table">
          <div className="card-head">
            <h2>Trips <span className="tp-count">{n(filter[2])}</span></h2><span className="spacer" />
            <nav className="seg" aria-label="Filter trips" style={{ margin: 0 }}>
              {FILTERS.map(([key, label, st]) => (
                <Link key={key} href={`/fleet/trips?s=${key}`} aria-current={key === filter[0] ? "page" : undefined}>{label}<span className="n">{n(st)}</span></Link>
              ))}
            </nav>
          </div>
          <div className="scroll">
            <table>
              <thead><tr><th>Trip</th><th>Vehicle</th><th>From</th><th>To</th><th className="num">Load</th><th>When</th><th>Status</th></tr></thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.id} className={x.id === sel?.id ? "sel" : undefined}>
                    <td><Link className="row-link" href={`/fleet/trips?s=${filter[0]}&t=${x.id}`} scroll={false}>{x.code}</Link></td>
                    <td>{x.vehicles ? <Plate reg={x.vehicles.reg_no} size="sm" /> : "—"}</td>
                    <td>{x.origin_name}</td><td>{x.destination_name}</td>
                    <td className="num">{kg(x.load_kg)}</td>
                    <td>{x.delivered_at ? when(x.delivered_at) : x.eta ? `ETA ${when(x.eta)}` : when(x.planned_at)}</td>
                    <td><Status s={x.status} /></td>
                  </tr>
                ))}
                {!list.length && <tr><td colSpan={7} className="empty">No trips here yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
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
          <label className="ck-inline"><input type="checkbox" name="override" /> Plan anyway, even if a document or licence has expired</label>
        </ActionForm>
      </section>
    </>
  );
}
