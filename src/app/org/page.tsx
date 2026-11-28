import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Kpi, { Delta } from "@/components/Kpi";
import BarChart from "@/components/BarChart";
import Truck from "@/components/Truck";
import TripProgress from "@/components/TripProgress";
import Status from "@/components/Status";

export const metadata = { title: "Dashboard" };

export default async function OrgDashboard() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const org = me.org_id!;
  const since60 = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  const [{ data: daily }, { data: stock }, { data: pending }, { data: wallet }, { data: trips }, { data: receipts }, { data: credits }, { data: reports }] = await Promise.all([
    db.from("v_daily_intake").select("day, receipts, collectors, kg, cents").eq("org_id", org).gte("day", since60).order("day"),
    db.from("v_stock").select("material, on_hand_kg").eq("org_id", org).gt("on_hand_kg", 0).order("on_hand_kg", { ascending: false }),
    db.from("payouts").select("amount_cents").eq("org_id", org).eq("status", "pending_approval"),
    db.from("v_wallet").select("balance_cents, committed_cents").eq("org_id", org).maybeSingle(),
    db.from("trips").select("id, code, status, origin_name, destination_name, load_kg, vehicles(reg_no, kind, capacity_kg)").eq("org_id", org).in("status", ["planned", "loading", "in_transit", "arrived"]).order("planned_at").limit(4),
    db.from("collections").select("id, receipt_no, posted_at, total_kg, total_cents, collectors(full_name), payouts(status)").eq("org_id", org).order("posted_at", { ascending: false }).limit(6),
    db.from("epr_credits").select("kg").eq("org_id", org).eq("status", "available"),
    db.from("waste_reports").select("id").neq("status", "closed"),
  ]);

  // zero-filled 30-day series and the 30 days before it
  const byDay = new Map<string, { kg: number; cents: number; receipts: number; collectors: number }>();
  (daily ?? []).forEach((d: { day: string; kg: number; cents: number; receipts: number; collectors: number }) => byDay.set(String(d.day), { kg: Number(d.kg), cents: Number(d.cents), receipts: Number(d.receipts), collectors: Number(d.collectors) }));
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10));
  const prevDays = Array.from({ length: 30 }, (_, i) => new Date(Date.now() - (59 - i) * 864e5).toISOString().slice(0, 10));
  const sum = (ds: string[], f: (x: { kg: number; cents: number; receipts: number }) => number) => ds.reduce((a, d) => a + (byDay.has(d) ? f(byDay.get(d)!) : 0), 0);
  const kg30 = sum(days, (x) => x.kg), kgPrev = sum(prevDays, (x) => x.kg);
  const cents30 = sum(days, (x) => x.cents), centsPrev = sum(prevDays, (x) => x.cents);
  const rec30 = sum(days, (x) => x.receipts);
  const stockRows = (stock ?? []).slice(0, 7).map((s: { material: string; on_hand_kg: number }) => ({ label: s.material, value: Number(s.on_hand_kg) }));
  const stockTotal = (stock ?? []).reduce((a: number, s: { on_hand_kg: number }) => a + Number(s.on_hand_kg), 0);
  type T = { id: string; code: string; status: string; origin_name: string; destination_name: string; load_kg: number; vehicles: { reg_no: string; kind: string; capacity_kg: number } };
  const ts = (trips ?? []) as unknown as T[];
  const lead = ts.find((t) => t.status === "in_transit") ?? ts[0];

  return (
    <>
      <Greeting name={me.full_name} description={`Here's what's happening at ${me.org_name ?? "your yard"} today.`}>
        {me.has_fleet && <Link className="btn secondary" href="/fleet/trips">Track trucks</Link>}
        <Link className="btn" href="/yard">New weigh-in</Link>
      </Greeting>

      <div className="grid">
        <Kpi lead label="Recovered, 30 days" value={kg(kg30)} spark={days.slice(-14).map((d) => byDay.get(d)?.kg ?? 0)} hint={<Delta now={kg30} before={kgPrev} />} />
        <Kpi label="Paid to collectors" value={kes(cents30)} spark={days.slice(-14).map((d) => byDay.get(d)?.cents ?? 0)} hint={<Delta now={cents30} before={centsPrev} />} />
        <Kpi label="Payout float" value={kes(wallet?.balance_cents ?? 0)} hint={(pending ?? []).length ? `${(pending ?? []).length} payouts need approval` : "nothing waiting"} />
        <Kpi label="EPR credits ready" value={kg((credits ?? []).reduce((a: number, c: { kg: number }) => a + Number(c.kg), 0))} hint="to sell to producers" />
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Intake</h2><span className="muted">{rec30} receipts in 30 days</span><span className="spacer" /><Link href="/org/reports">Full report</Link></div>
          <BarChart data={days.map((d) => ({ x: d, y: byDay.get(d)?.kg ?? 0 }))} format={(n) => kg(n)} label="Kilograms received per day, last 30 days" />
        </section>
        <section className="card">
          <div className="card-head"><h2>Stock on hand</h2><span className="spacer" /><Link href="/yard/batches">Batches</Link></div>
          <div className="stock-total"><b>{kg(stockTotal)}</b><span>in the yard across {(stock ?? []).length} materials</span></div>
          <ul className="stock-list">
            {stockRows.map((r) => (
              <li key={r.label}>
                <span className="sl-name">{r.label}</span>
                <span className="sl-bar"><i style={{ width: `${stockTotal ? (100 * r.value) / stockRows[0].value : 0}%` }} /></span>
                <span className="sl-kg">{kg(r.value)}</span>
                <span className="sl-pct">{stockTotal ? Math.round((100 * r.value) / stockTotal) : 0}%</span>
              </li>
            ))}
            {!stockRows.length && <li className="muted">Nothing in stock. Weigh-ins add to it.</li>}
          </ul>
        </section>
      </div>

      <div className="split">
        {me.has_fleet ? <section className="card">
          <div className="card-head"><h2>On the road</h2><span className="spacer" /><Link href="/fleet/trips">All trips</Link></div>
          {lead ? (
            <>
              <div className="row"><b>{lead.vehicles?.reg_no}</b><span className="muted">{lead.code}</span><span className="spacer" /><Status s={lead.status} /></div>
              <div style={{ margin: ".75rem auto", maxWidth: 340 }}><Truck pct={(100 * Number(lead.load_kg)) / Number(lead.vehicles?.capacity_kg || 1)} kind={lead.vehicles?.kind} /></div>
              <TripProgress status={lead.status} from={lead.origin_name} to={lead.destination_name} />
              {ts.length > 1 && (
                <ul className="feed" style={{ marginTop: ".75rem" }}>
                  {ts.filter((t) => t.id !== lead.id).map((t) => (
                    <li key={t.id}><span><Link href={`/fleet/trips/${t.id}`}>{t.code}</Link> {t.vehicles?.reg_no} to {t.destination_name}</span><time><Status s={t.status} /></time></li>
                  ))}
                </ul>
              )}
            </>
          ) : <p className="muted">No trucks out. <Link href="/fleet/trips#new">Plan a trip</Link> when a batch is ready to go.</p>}
        </section> : (
          <section className="card">
            <div className="card-head"><h2>Moving material</h2></div>
            <p className="muted" style={{ marginTop: 0 }}>Recyclers collect from you, or you hire transport. If you run your own trucks or pickups, turn on fleet to add vehicles and drivers and track every load live.</p>
            <Link className="btn secondary" href="/org/settings#fleet">We have vehicles</Link>
          </section>
        )}
        <section className="card">
          <div className="card-head"><h2>Latest receipts</h2><span className="spacer" /><Link href="/yard/receipts">All</Link></div>
          <ul className="feed">
            {(receipts ?? []).map((r: { id: string; receipt_no: string; posted_at: string; total_kg: number; total_cents: number; collectors: unknown; payouts: unknown }) => (
              <li key={r.id}>
                <span><b>{(r.collectors as { full_name: string })?.full_name}</b> · {kg(r.total_kg)} · {kes(r.total_cents)}</span>
                <time>{when(r.posted_at)}</time>
              </li>
            ))}
            {!receipts?.length && <li><span className="muted">No receipts yet. Your first weigh-in will show here.</span><time /></li>}
          </ul>
          {(reports ?? []).length > 0 && <div className="banner info" style={{ marginTop: "1rem", marginBottom: 0 }}>{(reports ?? []).length} open waste report(s) involve your organization. <Link href="/reports">See reports</Link></div>}
        </section>
      </div>
    </>
  );
}
