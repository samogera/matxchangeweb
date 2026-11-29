import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import LiveMap, { type MapPlace } from "@/components/LiveMap";
import UseMyLocation from "@/components/company/UseMyLocation";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Businesses" };

const KINDS: [string, string][] = [["apartment", "Apartments"], ["estate", "Estate"], ["hotel", "Hotel"], ["restaurant", "Restaurant"], ["office", "Office"], ["school", "School"],
  ["hospital", "Hospital"], ["mall", "Mall"], ["market", "Market"], ["factory", "Factory"], ["business", "Business"], ["other", "Other"]];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WASTE = ["PET bottles", "HDPE", "Cardboard", "White office paper", "Glass bottles", "Aluminium cans", "Mixed", "Organic", "E-waste"];
const PERIOD: Record<string, string> = { per_pickup: "per pickup", weekly: "a week", monthly: "a month" };

async function saveClient(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const name = String(f.get("name") ?? "").trim();
  if (!name) return { error: "Enter the business or building name." };
  const lat = f.get("lat") ? Number(f.get("lat")) : null, lng = f.get("lng") ? Number(f.get("lng")) : null;
  if (lat != null && !(lat > -5 && lat < 5.5 && lng != null && lng > 33.5 && lng < 42.5)) return { error: "That location isn't in Kenya. Check the coordinates." };
  const fee = String(f.get("fee") ?? "").replace(/[^\d.]/g, "");
  const row = {
    name, kind: f.get("kind") || "business", contact_name: f.get("contact_name") || null,
    contact_phone: String(f.get("contact_phone") ?? "").replace(/\D/g, "").replace(/^0/, "254") || null,
    address: f.get("address") || null, ward: f.get("ward") || null, lat, lng,
    pickup_days: f.getAll("days").map(String), waste_types: f.getAll("waste").map(String),
    fee_cents: fee ? Math.round(Number(fee) * 100) : null, fee_period: f.get("fee_period") || "monthly",
    est_kg_per_pickup: f.get("kg") ? Number(f.get("kg")) : null, notes: f.get("notes") || null,
  };
  const db = await supabaseServer();
  const id = String(f.get("id") ?? "");
  const { error } = id ? await db.from("pickup_clients").update(row).eq("id", id) : await db.from("pickup_clients").insert({ ...row, org_id: f.get("org_id") });
  if (error) return { error: error.message };
  revalidatePath("/fleet/clients");
  return { ok: id ? "Saved" : "Business added" };
}

async function removeClient(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("pickup_clients").update({ active: false }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/fleet/clients");
  return { ok: "Removed" };
}

type C = { id: string; name: string; kind: string; contact_name: string | null; contact_phone: string | null; address: string | null; ward: string | null; lat: number | null; lng: number | null;
  pickup_days: string[]; waste_types: string[]; fee_cents: number | null; fee_period: string; est_kg_per_pickup: number | null; notes: string | null };

export default async function Businesses({ searchParams }: { searchParams: Promise<{ k?: string; day?: string }> }) {
  const me = await requirePortal("/fleet");
  const { k, day } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("pickup_clients").select("*").eq("org_id", me.org_id!).eq("active", true).order("name");
  const all = (data ?? []) as C[];
  const list = all.filter((c) => (!k || c.kind === k) && (!day || c.pickup_days.includes(day)));
  const today = DAYS[(new Date().getDay() + 6) % 7];
  const due = all.filter((c) => c.pickup_days.includes(today));
  const monthly = (c: C) => !c.fee_cents ? 0 : c.fee_period === "monthly" ? c.fee_cents : c.fee_period === "weekly" ? c.fee_cents * 4.33 : c.fee_cents * c.pickup_days.length * 4.33;
  const kgWeek = all.reduce((a, c) => a + Number(c.est_kg_per_pickup ?? 0) * c.pickup_days.length, 0);
  const places: MapPlace[] = list.filter((c) => c.lat != null && c.lng != null).map((c) => ({ lat: Number(c.lat), lng: Number(c.lng), label: `${c.name}${c.pickup_days.length ? ` · ${c.pickup_days.join(", ")}` : ""}`, kind: "site" }));
  const canEdit = ["org_admin", "fleet_manager", "yard_operator"].includes(me.role);

  const Fields = ({ c }: { c?: C }) => (
    <>
      <label>Business or building<input name="name" defaultValue={c?.name} placeholder="e.g. Garden Estate Apartments" required /></label>
      <label>Type<select name="kind" defaultValue={c?.kind ?? "apartment"}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Contact person<input name="contact_name" defaultValue={c?.contact_name ?? ""} placeholder="Caretaker or manager" /></label>
      <label>Contact phone<input name="contact_phone" defaultValue={c?.contact_phone ?? ""} inputMode="tel" placeholder="0712 345 678" /></label>
      <label>Address or directions<input name="address" defaultValue={c?.address ?? ""} /></label>
      <label>Ward<input name="ward" defaultValue={c?.ward ?? ""} /></label>
      <label>Latitude<input name="lat" inputMode="decimal" defaultValue={c?.lat ?? ""} placeholder="-1.2290" /></label>
      <label>Longitude<input name="lng" inputMode="decimal" defaultValue={c?.lng ?? ""} placeholder="36.8760" /></label>
      <UseMyLocation />
      <fieldset className="chips-field"><legend>Pickup days</legend>
        {DAYS.map((d) => <label key={d} className="chip-ck"><input type="checkbox" name="days" value={d} defaultChecked={c?.pickup_days.includes(d)} /><span>{d}</span></label>)}
      </fieldset>
      <fieldset className="chips-field"><legend>What they give</legend>
        {WASTE.map((w) => <label key={w} className="chip-ck"><input type="checkbox" name="waste" value={w} defaultChecked={c?.waste_types.includes(w)} /><span>{w}</span></label>)}
      </fieldset>
      <label>Fee they pay you (KES)<input name="fee" inputMode="decimal" defaultValue={c?.fee_cents ? c.fee_cents / 100 : ""} placeholder="0 if free" /></label>
      <label>Charged<select name="fee_period" defaultValue={c?.fee_period ?? "monthly"}><option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="per_pickup">Per pickup</option></select></label>
      <label>Usual kg per pickup<input name="kg" inputMode="decimal" defaultValue={c?.est_kg_per_pickup ?? ""} /></label>
      <label className="wide">Notes for drivers<input name="notes" defaultValue={c?.notes ?? ""} placeholder="Gate code, where the bins are, who signs" /></label>
    </>
  );

  return (
    <>
      <div className="crumbs"><Link href="/fleet">Fleet</Link><span>›</span><span>Businesses</span></div>
      <header className="wl-head">
        <div><h1>Businesses</h1><p className="muted">Apartments, hotels, restaurants, schools and offices your trucks collect from: where they are, when you pick up and what they pay.</p></div>
        {canEdit && <a className="btn" href="#add">Add a business</a>}
      </header>

      <div className="mo-kpis">
        <div className="mo-kpi"><span>Businesses</span><b>{all.length}</b><em>{new Set(all.map((c) => c.kind)).size} types</em></div>
        <div className="mo-kpi"><span>Pickups today ({today})</span><b>{due.length}</b><em>{due.map((c) => c.name.split(",")[0]).slice(0, 2).join(", ") || "None scheduled"}</em></div>
        <div className="mo-kpi"><span>Collection fees</span><b>{kes(Math.round(all.reduce((a, c) => a + monthly(c), 0)))}</b><em>expected a month</em></div>
        <div className="mo-kpi"><span>Material a week</span><b>{kg(kgWeek)}</b><em>from scheduled pickups</em></div>
      </div>

      <nav className="mk-chips" aria-label="Filter">
        <Link href="/fleet/clients" aria-current={!k && !day ? "true" : undefined}>All</Link>
        {DAYS.map((d) => <Link key={d} href={`/fleet/clients?day=${d}`} aria-current={day === d ? "true" : undefined}>{d === today ? `Today, ${d}` : d}</Link>)}
        {KINDS.filter(([v]) => all.some((c) => c.kind === v)).map(([v, l]) => <Link key={v} href={`/fleet/clients?k=${v}`} aria-current={k === v ? "true" : undefined}>{l}</Link>)}
      </nav>

      {places.length > 0 && <section className="card" style={{ padding: 0, overflow: "hidden" }}><LiveMap places={places} height={340} live={false} /></section>}

      <div className="dr-grid">
        {list.map((c) => (
          <article key={c.id} className="dr biz">
            <header>
              <span className="biz-kind">{KINDS.find(([v]) => v === c.kind)?.[1] ?? c.kind}</span>
              <div><b>{c.name}</b><span className="cell-sub">{[c.address, c.ward].filter(Boolean).join(", ") || "No address"}</span></div>
            </header>
            <div className="biz-days">{DAYS.map((d) => <span key={d} className={c.pickup_days.includes(d) ? "on" : undefined}>{d[0]}</span>)}</div>
            <dl>
              <div><dt>Contact</dt><dd>{c.contact_name ?? "—"}{c.contact_phone ? <> · <a href={`tel:+${c.contact_phone}`}>+{c.contact_phone}</a></> : null}</dd></div>
              <div><dt>Gives</dt><dd>{c.waste_types.join(", ") || "—"}</dd></div>
              <div><dt>Usual load</dt><dd>{c.est_kg_per_pickup ? kg(c.est_kg_per_pickup) : "—"}</dd></div>
              <div><dt>Fee</dt><dd>{c.fee_cents ? `${kes(c.fee_cents)} ${PERIOD[c.fee_period]}` : "Free pickup"}</dd></div>
              {c.notes && <div><dt>Notes</dt><dd>{c.notes}</dd></div>}
            </dl>
            <div className="row" style={{ gap: ".5rem", flexWrap: "wrap" }}>
              {c.lat != null && <a className="btn secondary sm" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">Directions</a>}
              <Link className="btn secondary sm" href={`/fleet/trips?s=planned#new`}>Plan a pickup</Link>
            </div>
            {canEdit && (
              <details className="dr-edit">
                <summary className="linklike">Edit</summary>
                <ActionForm action={saveClient} submit="Save" className="grid-form"><input type="hidden" name="id" value={c.id} /><Fields c={c} /></ActionForm>
                <ActionForm action={removeClient} submit="Remove business" variant="danger" confirm={`Remove ${c.name}?`}><input type="hidden" name="id" value={c.id} /></ActionForm>
              </details>
            )}
          </article>
        ))}
        {!list.length && <div className="card empty">No businesses here yet.</div>}
      </div>

      {canEdit && (
        <section className="card" id="add" style={{ marginTop: "1rem" }}>
          <h2 style={{ marginTop: 0 }}>Add a business</h2>
          <ActionForm action={saveClient} submit="Add business" className="grid-form"><input type="hidden" name="org_id" value={me.org_id!} /><Fields /></ActionForm>
        </section>
      )}
    </>
  );
}
