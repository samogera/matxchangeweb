import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import LiveMap, { type MapPlace } from "@/components/LiveMap";
import { ClientFields, DAYS, KINDS, type C } from "./fields";
import { saveClient } from "./actions";
import PlaceIcon from "@/components/PlaceIcon";

export const metadata = { title: "Businesses" };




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

      <div className="bz-grid">
        {list.map((c) => (
          <Link key={c.id} href={`/fleet/clients/${c.id}`} className="bz">
            <span className={`bz-ico k-${c.kind}`}><PlaceIcon kind={c.kind} /></span>
            <span className="bz-main">
              <b>{c.name}</b>
              <span>{KINDS.find(([v]) => v === c.kind)?.[1] ?? c.kind}{c.ward ? ` · ${c.ward}` : ""}</span>
              <span className="bz-days">{DAYS.map((d) => <i key={d} className={c.pickup_days.includes(d) ? "on" : undefined}>{d[0]}</i>)}</span>
            </span>
            <span className="bz-fee">
              <b>{c.fee_cents ? kes(Math.round(monthly(c))) : "Free"}</b>
              <span>{c.fee_cents ? "a month" : "pickup"}</span>
            </span>
          </Link>
        ))}
        {!list.length && <div className="card empty">No businesses here yet.</div>}
      </div>

      {canEdit && (
        <section className="card" id="add" style={{ marginTop: "1rem" }}>
          <h2 style={{ marginTop: 0 }}>Add a business</h2>
          <ActionForm action={saveClient} submit="Add business" className="grid-form"><input type="hidden" name="org_id" value={me.org_id!} /><ClientFields /></ActionForm>
        </section>
      )}
    </>
  );
}
