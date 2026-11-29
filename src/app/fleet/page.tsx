import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, normalisePhone, when } from "@/lib/format";
import Truck from "@/components/Truck";
import Plate from "@/components/Plate";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import LiveMap, { type MapPlace, type MapVehicle } from "@/components/LiveMap";
import type { ActionState } from "@/lib/actions";
import { docState, per100, type Fuel, type Trip } from "@/lib/fleet";

export const metadata = { title: "Fleet" };

type Vehicle = {
  id: string; reg_no: string; kind: string; make_model: string | null; capacity_kg: number; driver_name: string | null;
  driver_phone: string | null; driver_user_id: string | null; status: string; last_ping_at: string | null; active: boolean;
  last_lat: number | null; last_lng: number | null; last_speed_kmh: number | null;
  make: string | null; model: string | null; year: number | null; insurer: string | null; insurance_expiry: string | null; inspection_expiry: string | null; odometer_km: number | null;
  use_type: string;
};
async function addVehicle(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const phone = f.get("driver_phone") ? normalisePhone(String(f.get("driver_phone"))) : null;
  if (f.get("use_type") !== "company" && !(Number(f.get("capacity_kg")) > 0)) return { error: "Enter how many kilos it can carry, or choose Company use only." };
  const { error } = await db.from("vehicles").insert({
    org_id: f.get("org_id"), reg_no: String(f.get("reg_no")).toUpperCase().trim(), kind: f.get("kind"),
    make: f.get("make") || null, model: f.get("model") || null, make_model: [f.get("make"), f.get("model")].filter(Boolean).join(" ") || null,
    year: f.get("year") ? Number(f.get("year")) : null, insurer: f.get("insurer") || null,
    insurance_expiry: f.get("insurance_expiry") || null, inspection_expiry: f.get("inspection_expiry") || null,
    capacity_kg: f.get("use_type") === "company" ? Number(f.get("capacity_kg")) || 0 : Number(f.get("capacity_kg")),
    use_type: f.get("use_type") === "company" ? "company" : "cargo",
    driver_name: f.get("driver_name") || null, driver_phone: phone, driver_user_id: f.get("driver_user_id") || null,
  });
  if (error) return { error: error.code === "23505" ? "A vehicle with that registration is already in your fleet." : error.message };
  revalidatePath("/fleet");
  return { ok: "Vehicle added" };
}

async function updateVehicle(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("vehicles").update({
    status: f.get("status"), driver_user_id: f.get("driver_user_id") || null,
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/fleet");
  return { ok: "Saved" };
}

async function retireVehicle(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("vehicles").update({ active: false, status: "maintenance" }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/fleet");
  return { ok: "Vehicle removed from the fleet" };
}

const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
};
const initials = (n: string | null) => (n ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const KIND_LABEL: Record<string, string> = { truck: "Truck", lorry: "Lorry", pickup: "Pickup", van: "Van", tuktuk: "Tuk-tuk", handcart: "Handcart", car: "Car", motorbike: "Motorbike" };
const STATUS_LABEL: Record<string, string> = { planned: "Planned", loading: "Loading", in_transit: "On route", arrived: "At the gate", delivered: "Delivered" };

type LiveTrip = Trip & {
  origin_name: string; origin_lat: number | null; origin_lng: number | null; destination_lat: number | null; destination_lng: number | null;
  material_summary: string | null; departed_at: string | null; eta: string | null; planned_at: string;
};

export default async function Fleet({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const me = await requirePortal("/fleet");
  const { v: pick } = await searchParams;
  const db = await supabaseServer();
  const since = new Date(Date.now() - 7 * 864e5);
  since.setHours(0, 0, 0, 0);
  const [{ data: vehicles }, { data: live }, { data: drivers }, { data: sites }, { data: week }, { data: events }] = await Promise.all([
    db.from("vehicles").select("*").eq("org_id", me.org_id!).eq("active", true).order("reg_no"),
    db.from("trips").select("id, vehicle_id, code, status, load_kg, destination_name, origin_name, origin_lat, origin_lng, destination_lat, destination_lng, material_summary, departed_at, eta, planned_at")
      .eq("org_id", me.org_id!).in("status", ["planned", "loading", "in_transit", "arrived"]).order("planned_at"),
    db.from("profiles").select("id, full_name, phone, avatar_url").eq("org_id", me.org_id!).eq("role", "driver").order("full_name"),
    db.from("sites").select("name, lat, lng").eq("org_id", me.org_id!),
    db.from("trips").select("planned_at, status, load_kg").eq("org_id", me.org_id!).gte("planned_at", since.toISOString()),
    db.from("trip_events").select("id, kind, label, at").eq("org_id", me.org_id!).order("at", { ascending: false }).limit(4),
  ]);
  const { data: dreps } = await db.from("driver_reports").select("id, type, kind, urgency, description, created_at, vehicle_id").eq("org_id", me.org_id!).in("status", ["open", "seen"]).order("created_at", { ascending: false }).limit(3);
  const { data: fuelRows } = await db.from("fuel_logs").select("vehicle_id, litres, cost_cents, odometer_km, filled_at").eq("org_id", me.org_id!).gte("filled_at", new Date(Date.now() - 90 * 864e5).toISOString());
  const fuel = (fuelRows ?? []) as Fuel[];
  const fuelOf = (id: string) => fuel.filter((f) => f.vehicle_id === id);
  const month = Date.now() - 30 * 864e5;
  const vs = (vehicles ?? []) as Vehicle[];
  const trips = (live ?? []) as LiveTrip[];
  // One live trip per truck; if a truck has a running trip and a planned one, the running one wins.
  const rank = (s: string) => ["in_transit", "arrived", "loading", "planned"].indexOf(s);
  const tripBy = new Map<string, LiveTrip>();
  for (const t of [...trips].sort((a, b) => rank(a.status) - rank(b.status))) if (!tripBy.has(t.vehicle_id)) tripBy.set(t.vehicle_id, t);
  const onRoad = vs.filter((v) => v.status === "on_trip");
  const capacity = vs.reduce((a, v) => a + Number(v.capacity_kg), 0);
  const moving = [...tripBy.values()].filter((t) => t.status === "in_transit");
  const loaded = moving.reduce((a, t) => a + Number(t.load_kg), 0);
  const roadCap = moving.reduce((a, t) => a + Number(vs.find((v) => v.id === t.vehicle_id)?.capacity_kg ?? 0), 0);
  const isAdmin = me.role === "org_admin" || me.role === "fleet_manager";
  const stale = (t: string | null) => !t || Date.now() - new Date(t).getTime() > 15 * 60_000;
  type Driver = { id: string; full_name: string | null; phone: string | null; avatar_url: string | null };
  const driverOptions = (drivers ?? []).map((d: Driver) => <option key={d.id} value={d.id}>{d.full_name ?? d.phone ?? "Driver"}</option>);

  // The truck in focus: the one picked, else the first on the road, else the first truck.
  const sel = vs.find((v) => v.id === pick) ?? onRoad[0] ?? vs[0];
  const st = sel ? tripBy.get(sel.id) : undefined;
  const { data: pings } = st ? await db.from("vehicle_pings").select("lat, lng").eq("trip_id", st.id).order("at").limit(800) : { data: [] };
  const route = ((pings ?? []) as { lat: number; lng: number }[]).map((p) => [Number(p.lat), Number(p.lng)] as [number, number]);
  const o: [number, number] | null = st?.origin_lat != null ? [Number(st.origin_lat), Number(st.origin_lng)] : null;
  const d: [number, number] | null = st?.destination_lat != null ? [Number(st.destination_lat), Number(st.destination_lng)] : null;
  const here: [number, number] | null = route.length ? route[route.length - 1] : sel?.last_lat != null ? [Number(sel.last_lat), Number(sel.last_lng)] : o;
  const left = here && d ? km(here, d) : null;
  const total = o && d ? km(o, d) : null;
  const progress = st?.status === "in_transit" && left != null && total ? Math.max(5, Math.min(95, 100 * (1 - left / total))) : st?.status === "arrived" ? 100 : 0;
  const mins = st?.eta ? Math.max(0, Math.round((Date.parse(st.eta) - Date.now()) / 60000)) : left != null ? Math.round((left / 35) * 60) : null;

  const mapVehicles: MapVehicle[] = vs.map((v) => ({ id: v.id, reg_no: v.reg_no, status: v.status, lat: v.last_lat, lng: v.last_lng, kind: v.kind, label: `${v.reg_no}${v.driver_name ? ` · ${v.driver_name}` : ""}` }));
  const places: MapPlace[] = ((sites ?? []) as { name: string; lat: number | null; lng: number | null }[])
    .filter((x) => x.lat != null && x.lng != null).map((x) => ({ lat: Number(x.lat), lng: Number(x.lng), label: x.name, kind: "yard" }));
  if (d && st) places.push({ lat: d[0], lng: d[1], label: st.destination_name, kind: "destination" });
  const planned: [number, number][] = here && d && st?.status === "in_transit" ? [here, d] : [];

  // Alerts: trucks on a trip that stopped sending GPS, then the latest trip events.
  const alerts = [
    ...((dreps ?? []) as { id: string; type: string; kind: string; urgency: string; description: string | null; created_at: string; vehicle_id: string | null }[]).map((r) => ({
      key: `dr-${r.id}`, title: r.type === "renewal" ? `Renewed ${r.kind.replace(/_/g, " ")} to check` : `${r.urgency === "urgent" ? "Urgent: " : ""}driver reported ${r.kind.replace(/_/g, " ")}`,
      text: `${vs.find((v) => v.id === r.vehicle_id)?.reg_no ?? "Driver"}${r.description ? `: ${r.description}` : ". Open Driver reports to accept it."}`, at: r.created_at, bad: r.urgency === "urgent" })),
    ...vs.flatMap((v) => ([["Insurance", v.insurance_expiry], ["Inspection", v.inspection_expiry]] as const)
      .filter(([, d]) => ["bad", "soon"].includes(docState(d).k))
      .map(([what, d]) => ({ key: `${what}-${v.id}`, title: `${what} ${docState(d).k === "bad" ? "expired" : "due soon"}`, text: `${v.reg_no}: ${docState(d).label.toLowerCase()}.`, at: null as string | null, bad: docState(d).k === "bad" }))),
    ...onRoad.filter((v) => stale(v.last_ping_at)).map((v) => ({ key: `gps-${v.id}`, title: "GPS gone quiet", text: `${v.reg_no} hasn't reported a location since ${when(v.last_ping_at)}.`, at: v.last_ping_at, bad: true })),
    ...((events ?? []) as { id: number; kind: string; label: string; at: string }[]).map((e) => ({ key: `e-${e.id}`, title: e.kind === "issue" ? "Issue reported" : e.kind === "checkpoint" ? "Checkpoint" : STATUS_LABEL[e.kind] ?? "Trip update", text: e.label, at: e.at, bad: e.kind === "issue" })),
  ].slice(0, 3);

  // Trips per day, last 7 days
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(since); x.setDate(x.getDate() + i + 1); return x; });
  const perDay = days.map((x) => ((week ?? []) as { planned_at: string }[]).filter((t) => new Date(t.planned_at).toDateString() === x.toDateString()).length);
  const peak = Math.max(1, ...perDay);
  const fill = roadCap ? Math.round((100 * loaded) / roadCap) : 0;

  const driverOf = (v: Vehicle | undefined) => (v?.driver_user_id ? (drivers ?? []).find((x: Driver) => x.id === v.driver_user_id) as Driver | undefined : undefined);
  const roster = [
    ...(drivers ?? []).map((x: Driver) => ({ key: x.id, name: x.full_name ?? x.phone ?? "Driver", phone: x.phone, avatar: x.avatar_url, v: vs.find((v) => v.driver_user_id === x.id) })),
    ...vs.filter((v) => !v.driver_user_id && v.driver_name && v.driver_name !== "Not assigned").map((v) => ({ key: v.id, name: v.driver_name!, phone: v.driver_phone, avatar: null as string | null, v })),
  ];
  const selDriver = driverOf(sel);

  return (
    <div className="fx">
      <header className="fx-head">
        <div>
          <h1>Fleet</h1>
          <p className="muted">{vs.length} vehicles · {onRoad.length} on the road · {kg(capacity)} total capacity</p>
        </div>
        <div className="fx-actions">
          <Link className="btn secondary" href="/fleet/trips">All trips</Link>
          <Link className="btn" href="/fleet/trips#new">Plan a trip</Link>
        </div>
      </header>

      <nav className="fx-vstrip" aria-label="Choose a vehicle">
        {vs.map((v) => {
          const t = tripBy.get(v.id);
          const pct = t ? (100 * Number(t.load_kg)) / Number(v.capacity_kg) : 0;
          return (
            <Link key={v.id} className="fx-vcard" href={`/fleet?v=${v.id}`} scroll={false} aria-current={v.id === sel?.id ? "true" : undefined}>
              <div>
                <b>{v.reg_no}</b>
                <span>{v.use_type === "company" ? `${[v.make, v.model].filter(Boolean).join(" ") || KIND_LABEL[v.kind] || v.kind} · company use` : t ? `${t.material_summary ?? "Load"} ${kg(t.load_kg)}` : `${[v.make, v.model].filter(Boolean).join(" ") || KIND_LABEL[v.kind] || v.kind} · ${kg(v.capacity_kg)}`}</span>
                <em className={v.status}>{v.status === "maintenance" ? "In maintenance" : v.use_type === "company" ? "Fuel and upkeep only" : v.status === "on_trip" ? (t ? STATUS_LABEL[t.status] : "On a trip") : "At the yard"}</em>
              </div>
              <div className="fx-vimg"><Truck pct={pct} kind={v.kind} bare /></div>
            </Link>
          );
        })}
      </nav>

      <section className="fx-card fx-map">
        <LiveMap vehicles={mapVehicles} places={places} route={route} planned={planned} focusId={st ? sel?.id : undefined} height="100%" flush />
        <div className="fx-float fx-eta">
          <div className="fx-chips"><span className="on">Tracking</span><span>{sel?.reg_no ?? "No truck"}</span></div>
          {st ? (
            <>
              <span className="fx-k">{st.status === "in_transit" ? "Distance to arrival" : STATUS_LABEL[st.status]}</span>
              <b className="fx-big">{left != null && st.status === "in_transit" ? <>{left.toFixed(1)}<small>km</small>{mins != null && <> / {mins >= 60 ? <>{Math.floor(mins / 60)}<small>h</small>{mins % 60}<small>min</small></> : <>{mins}<small>min</small></>}</>}</> : st.code}</b>
              <span className="fx-k">To {st.destination_name}</span>
              <div className="fx-prog"><span style={{ width: `${progress}%` }} /></div>
              <Link className="fx-link" href={`/fleet/trips/${st.id}`}>Open trip</Link>
            </>
          ) : (
            <>
              <span className="fx-k">Status</span>
              <b className="fx-big fx-mid">{sel ? (sel.status === "maintenance" ? "In maintenance" : "At the yard") : "No trucks yet"}</b>
              {sel && sel.status !== "maintenance" && <Link className="fx-link" href="/fleet/trips#new">Send it on a trip</Link>}
            </>
          )}
        </div>
        <div className="fx-float fx-alerts">
          <span className="fx-k">Alerts and updates{(dreps ?? []).length > 0 && <Link href="/fleet/reports" style={{ float: "right" }}>Driver reports</Link>}</span>
          {alerts.map((a) => (
            <div key={a.key} className={a.bad ? "fx-alert bad" : "fx-alert"}>
              <div><b>{a.title}</b>{a.at && <time>{when(a.at)}</time>}</div>
              <p>{a.text}</p>
            </div>
          ))}
          {!alerts.length && <p className="muted" style={{ margin: ".3rem 0 0" }}>All quiet. Trip updates show up here.</p>}
        </div>
      </section>

      <div className="fx-row fx-row-2">
        <section className="fx-card">
          <div className="fx-title"><h2>Trip details</h2>{st && <Link href={`/fleet/trips/${st.id}`}>Open</Link>}</div>
          <div className="fx-person">
            <span className="avatar">{selDriver?.avatar_url
              ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={selDriver.avatar_url} alt="" width={34} height={34} />
              : initials(selDriver?.full_name ?? sel?.driver_name ?? null)}</span>
            <div><b>{selDriver?.full_name ?? sel?.driver_name ?? "No driver assigned"}</b><span className="cell-sub">{sel ? `${sel.reg_no} · ${sel.make_model ?? sel.kind}` : "—"}</span></div>
            <span className="spacer" />
            {(selDriver?.phone ?? sel?.driver_phone) && <a className="fx-round" href={`tel:+${selDriver?.phone ?? sel?.driver_phone}`} aria-label="Call the driver"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a>}
          </div>
          {st ? (
            <div className="fx-facts">
              <div><span className="fx-k">Load</span><b className="fx-num">{kg(st.load_kg)}</b><span className="cell-sub">{st.material_summary ?? "Mixed material"}</span></div>
              <div>
                <span className="fx-k">Route</span>
                <div className="fx-route"><span>{st.origin_name}</span><span>{st.destination_name}</span></div>
                <div className="fx-prog thin"><span style={{ width: `${progress}%` }} /></div>
                <span className="fx-k" style={{ marginTop: ".7rem" }}>{st.status === "in_transit" ? "Expected" : "Planned for"}</span>
                <b className="fx-num">{st.status === "in_transit" ? (st.eta ? when(st.eta) : mins != null ? `in ${mins} min` : "—") : when(st.planned_at)}</b>
              </div>
              <div><span className="fx-k">Status</span><span className={`tk-badge ${st.status}`}>{STATUS_LABEL[st.status]}</span><span className="fx-k" style={{ marginTop: ".9rem" }}>Trip</span><b>{st.code}</b></div>
            </div>
          ) : <p className="muted">This truck has no trip right now.</p>}
        </section>

        <section className="fx-card">
          <div className="fx-title"><h2>Current truck capacity</h2></div>
          {sel ? (
            <>
              <Truck pct={st ? (100 * Number(st.load_kg)) / Number(sel.capacity_kg) : 0} kind={sel.kind} label={`${sel.reg_no} load`} />
              <dl className="fx-dl">
                <div><dt>{sel.reg_no}</dt><dd className={`fx-state ${sel.status}`}>{sel.status === "on_trip" ? "On route" : sel.status === "maintenance" ? "Maintenance" : "Available"}</dd></div>
                <div><dt>Max load</dt><dd>{kg(sel.capacity_kg)}</dd></div>
                <div><dt>Speed</dt><dd>{sel.status === "on_trip" && sel.last_speed_kmh != null && !stale(sel.last_ping_at) ? `${Math.round(Number(sel.last_speed_kmh))} km/h` : "—"}</dd></div>
                <div><dt>Last GPS</dt><dd>{when(sel.last_ping_at)}</dd></div>
                <div><dt>Insurance</dt><dd className={`doc ${docState(sel.insurance_expiry).k}`}>{docState(sel.insurance_expiry).k === "ok" ? "Valid" : docState(sel.insurance_expiry).label}</dd></div>
                <div><dt>Fuel use</dt><dd>{per100(fuelOf(sel.id)) != null ? `${per100(fuelOf(sel.id))!.toFixed(1)} L/100 km` : "—"}</dd></div>
              </dl>
            </>
          ) : <p className="muted">Add your first truck below.</p>}
        </section>
      </div>

      <div className="fx-row fx-row-3">
        <section className="fx-card">
          <div className="fx-title"><h2>Trips this week</h2><span className="muted">{perDay.reduce((a, b) => a + b, 0)} trips</span></div>
          <svg className="fx-lolli" viewBox="0 0 280 130" role="img" aria-label={`Trips per day: ${perDay.join(", ")}`}>
            {perDay.map((n, i) => {
              const x = 20 + i * 40, y = 108 - (n / peak) * 86, top = n === peak && n > 0;
              return (
                <g key={i} className={top ? "top" : ""}>
                  <line x1={x} x2={x} y1={108} y2={n ? y : 106} />
                  {n > 0 && <circle cx={x} cy={y} r={top ? 5.5 : 3.5} />}
                  {top && <text x={x} y={y - 11} textAnchor="middle" className="lbl">{n} trips</text>}
                  <text x={x} y={126} textAnchor="middle">{days[i].toLocaleDateString("en-KE", { weekday: "short" }).slice(0, 2)}</text>
                </g>
              );
            })}
          </svg>
        </section>

        <section className="fx-card fx-accent">
          <div className="fx-title"><h2>Load on the road</h2></div>
          <div className="fx-hero"><b>{fill}</b><span>%</span></div>
          <svg className="fx-wave" viewBox="0 0 200 60" aria-hidden="true">
            <path d={`M0 50 C 30 50, 40 ${50 - fill * 0.3}, 70 ${46 - fill * 0.35} S 120 20, 140 ${54 - fill * 0.45} S 180 30, 200 ${40 - fill * 0.2}`} />
          </svg>
          <p>{moving.length ? `${kg(loaded)} moving in ${moving.length} truck${moving.length === 1 ? "" : "s"} right now.` : "No trucks moving right now."}</p>
        </section>

        <section className="fx-card">
          <div className="fx-title"><h2>Drivers</h2><span className="muted">{roster.length}</span></div>
          <ul className="fx-drivers">
            {roster.map((x) => {
              const t = x.v ? tripBy.get(x.v.id) : undefined;
              return (
                <li key={x.key}>
                  <span className="avatar sm">{x.avatar
                    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={x.avatar} alt="" width={28} height={28} />
                    : initials(x.name)}</span>
                  <div>
                    <b>{x.name}</b>
                    <span className="cell-sub">{x.v ? x.v.reg_no : "No truck"} · {t ? `${t.code}, ${STATUS_LABEL[t.status].toLowerCase()}` : x.v?.status === "maintenance" ? "maintenance" : "at the yard"}</span>
                  </div>
                  {x.v && <Link className="fx-round sm" href={`/fleet?v=${x.v.id}`} scroll={false} aria-label={`Track ${x.name}`}><svg viewBox="0 0 24 24"><path d="M12 21s-6-5.4-6-10a6 6 0 0 1 12 0c0 4.6-6 10-6 10zM12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4" /></svg></Link>}
                  {x.phone && <a className="fx-round sm" href={`tel:+${x.phone}`} aria-label={`Call ${x.name}`}><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></svg></a>}
                </li>
              );
            })}
            {!roster.length && <li className="muted">No drivers yet. Invite them under Team & sites with the role Driver.</li>}
          </ul>
        </section>
      </div>

      <h2 className="fx-section">Your vehicles</h2>
      <div className="vgrid">
        {vs.map((v) => {
          const t = tripBy.get(v.id);
          const pct = t ? (100 * Number(t.load_kg)) / Number(v.capacity_kg) : 0;
          return (
            <section key={v.id} className="card" style={{ marginBottom: 0 }}>
              <div className="row">
                <div>
                  <Plate reg={v.reg_no} href={`/fleet/vehicles/${v.id}`} />
                  <div className="cell-sub" style={{ marginTop: ".3rem" }}>{[v.make, v.model].filter(Boolean).join(" ") || v.make_model || KIND_LABEL[v.kind] || v.kind}{v.year ? `, ${v.year}` : ""} · {v.use_type === "company" ? "company use" : kg(v.capacity_kg)}</div>
                </div>
                <span className="spacer" />
                <Status s={v.status === "on_trip" ? "in_transit" : v.status} />
              </div>
              <div style={{ margin: "1rem 0 .5rem" }}><Truck pct={pct} kind={v.kind} bare={v.use_type === "company"} label={v.use_type === "company" ? v.reg_no : `${v.reg_no} ${Math.round(pct)}% loaded`} /></div>
              {v.use_type === "company" ? <p className="muted" style={{ margin: 0 }}>Company use: tracks fuel, maintenance, insurance and papers. Not sent on load trips.</p> : t ? (
                <p style={{ margin: 0 }}>
                  <Link className="row-link" href={`/fleet/trips/${t.id}`}>{t.code}</Link>
                  <span className="muted"> to {t.destination_name}, {kg(t.load_kg)}</span>
                </p>
              ) : <p className="muted" style={{ margin: 0 }}>No trip assigned</p>}
              <p className="cell-sub" style={{ margin: ".4rem 0 0" }}>
                Driver: {v.driver_name ?? "not set"}{v.driver_phone ? `, ${v.driver_phone}` : ""} · last GPS {when(v.last_ping_at)}
              </p>
              <dl className="vdocs">
                <div><dt>Insurance</dt><dd className={`doc ${docState(v.insurance_expiry).k}`}>{docState(v.insurance_expiry).label}</dd></div>
                <div><dt>Inspection</dt><dd className={`doc ${docState(v.inspection_expiry).k}`}>{docState(v.inspection_expiry).label}</dd></div>
                <div><dt>Fuel, 30 days</dt><dd>{(() => { const f = fuelOf(v.id).filter((x) => Date.parse(x.filled_at) > month); return f.length ? `${Math.round(f.reduce((a, x) => a + Number(x.litres), 0))} L · KES ${Math.round(f.reduce((a, x) => a + Number(x.cost_cents), 0) / 100).toLocaleString("en-KE")}` : "No fill-ups"; })()}</dd></div>
                <div><dt>Consumption</dt><dd>{per100(fuelOf(v.id)) != null ? `${per100(fuelOf(v.id))!.toFixed(1)} L/100 km` : "—"}</dd></div>
                <div><dt>Odometer</dt><dd>{v.odometer_km != null ? `${Math.round(Number(v.odometer_km)).toLocaleString("en-KE")} km` : "—"}</dd></div>
              </dl>
              <Link className="btn secondary" href={`/fleet/vehicles/${v.id}`} style={{ marginTop: ".7rem" }}>Records and fuel</Link>
              {isAdmin && (
                <div style={{ marginTop: ".8rem", display: "flex", flexWrap: "wrap", gap: ".5rem" }}>
                  <ActionForm action={updateVehicle} submit="Save" variant="secondary">
                    <input type="hidden" name="id" value={v.id} />
                    <select name="status" defaultValue={v.status} aria-label="Status">
                      <option value="available">Available</option><option value="on_trip">On trip</option><option value="maintenance">Maintenance</option>
                    </select>
                    <select name="driver_user_id" defaultValue={v.driver_user_id ?? ""} aria-label="Driver app login">
                      <option value="">No driver login</option>{driverOptions}
                    </select>
                  </ActionForm>
                  <ActionForm action={retireVehicle} submit="Remove" variant="secondary" confirm={`Remove ${v.reg_no} from the fleet? Its trip history stays.`}>
                    <input type="hidden" name="id" value={v.id} />
                  </ActionForm>
                </div>
              )}
            </section>
          );
        })}
        {!vs.length && <div className="card empty">No vehicles yet. Add your first truck below.</div>}
      </div>

      {isAdmin && (
        <section className="card" style={{ marginTop: "1rem" }}>
          <h2>Add a vehicle</h2>
          <ActionForm action={addVehicle} submit="Add vehicle" className="grid-form">
            <input type="hidden" name="org_id" value={me.org_id!} />
            <label>Registration<input name="reg_no" required placeholder="KDA 123X" /></label>
            <label>Type
              <select name="kind" defaultValue="truck">
                <option value="truck">Truck</option><option value="lorry">Lorry</option><option value="pickup">Pickup</option>
                <option value="van">Van</option><option value="tuktuk">Tuk-tuk</option><option value="handcart">Handcart</option>
                <option value="car">Car</option><option value="motorbike">Motorbike</option>
              </select>
            </label>
            <label>Used for
              <select name="use_type" defaultValue="cargo">
                <option value="cargo">Carrying loads on trips</option>
                <option value="company">Company use only (errands, staff, a private car)</option>
              </select>
            </label>
            <label>Make<input name="make" placeholder="Isuzu" /></label>
            <label>Model<input name="model" placeholder="FRR" /></label>
            <label>Year<input name="year" inputMode="numeric" placeholder="2021" /></label>
            <label>Insurer<input name="insurer" placeholder="e.g. Jubilee Allianz" /></label>
            <label>Insurance valid to<input type="date" name="insurance_expiry" /></label>
            <label>Inspection valid to<input type="date" name="inspection_expiry" /></label>
            <label>Load capacity (kg) <span className="opt">leave empty for company use</span><input name="capacity_kg" inputMode="numeric" placeholder="5000" /></label>
            <label>Driver name<input name="driver_name" /></label>
            <label>Driver phone<input name="driver_phone" placeholder="07…" /></label>
            <label>Driver app login
              <select name="driver_user_id" defaultValue=""><option value="">None yet</option>{driverOptions}</select>
            </label>
          </ActionForm>
          <p className="muted" style={{ marginBottom: 0 }}>
            To give a driver the phone app, ask your admin to invite them under Team & sites with the role Driver, then pick them here.
          </p>
        </section>
      )}
    </div>
  );
}
