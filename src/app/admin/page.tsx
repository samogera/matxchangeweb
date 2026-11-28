import Link from "next/link";
import ValueChain from "@/components/admin/ValueChain";
import LiveFeed from "@/components/admin/LiveFeed";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Kpi, { Delta } from "@/components/Kpi";
import BarChart from "@/components/BarChart";

export const metadata = { title: "Platform overview" };

type Stats = {
  orgs: number; orgs_by_kind: Record<string, number>; yards_live: number; users: number; collectors: number;
  collectors_new_30d: number; active_collectors_30d: number; kg_30d: number; kg_prev_30d: number; receipts_30d: number;
  paid_cents_30d: number; payouts: Record<string, { n: number; cents: number }>; sales_cents_30d: number;
  unpaid_invoices_cents: number; listed_batches: number; listed_kg: number; open_bids: number;
  credits_available_kg: number; credits_sold_kg: number; certificates: number; women_share_30d: number | null;
  sms_queued: number; sms_failed: number;
};
type OrgRow = { id: string; name: string; kind: string; county: string | null; kg_30d: number; paid_cents_30d: number; collectors: number; last_intake: string | null };

const PAYOUT_COLORS: Record<string, string> = {
  paid: "var(--ink)", queued: "#8a8580", processing: "#a9a39e", pending_approval: "#cdc8c3",
  failed: "var(--bad)", cancelled: "#e6e3e0",
};
const KIND_LABEL: Record<string, string> = {
  yard: "Yards", aggregator: "Aggregators", recycler: "Recyclers", producer: "Producers", pro: "PROs", county: "Counties",
};

export default async function AdminOverview() {
  const me = await requirePortal("/admin");
  const db = await supabaseServer();
  const [{ data: s }, { data: series }, { data: orgs }] = await Promise.all([
    db.rpc("admin_platform_stats"),
    db.rpc("admin_daily_series", { p_days: 30 }),
    db.rpc("admin_org_table"),
  ]);
  const st = (s ?? {}) as Stats;
  const days = ((series ?? []) as { day: string; kg: number; cents: number }[]).map((d) => ({ x: d.day, y: Number(d.kg) }));
  const top = ((orgs ?? []) as OrgRow[]).filter((o) => ["yard", "aggregator"].includes(o.kind)).slice(0, 6);
  const payouts = st.payouts ?? {};
  const payoutTotal = Object.values(payouts).reduce((a, p) => a + p.n, 0);

  return (
    <>
      <Greeting name={me.full_name} description="Here's everything moving through MatXchange in the last 30 days.">
        <Link className="btn secondary" href="/admin/system">System health</Link>
        <Link className="btn" href="/admin/orgs#new">Add organization</Link>
      </Greeting>

      <div className="grid">
        <Kpi lead label="Material recovered" value={kg(st.kg_30d)} spark={days.slice(-14).map((d) => d.y)} hint={<Delta now={Number(st.kg_30d)} before={Number(st.kg_prev_30d)} />} />
        <Kpi label="Paid to collectors" value={kes(st.paid_cents_30d)} hint={`${st.receipts_30d ?? 0} receipts`} />
        <Kpi label="Active collectors" value={st.active_collectors_30d ?? 0} hint={`${st.collectors ?? 0} registered, ${st.collectors_new_30d ?? 0} new`} />
        <Kpi label="Yards trading" value={`${st.yards_live ?? 0} / ${(st.orgs_by_kind?.yard ?? 0) + (st.orgs_by_kind?.aggregator ?? 0)}`} hint={`${st.orgs ?? 0} organizations on the platform`} />
      </div>

      <ValueChain />
      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Daily intake</h2><span className="spacer" /><span className="muted">kg, Nairobi time</span></div>
          <BarChart data={days} format={(n) => kg(n)} label="Kilograms collected per day over the last 30 days" />
        </section>
        <section className="card">
          <div className="card-head"><h2>Payouts</h2><span className="spacer" /><Link href="/admin/payouts">Open</Link></div>
          {payoutTotal ? (
            <>
              <div className="meter" aria-hidden="true">
                {Object.entries(payouts).map(([k, v]) => (
                  <span key={k} style={{ width: `${(100 * v.n) / payoutTotal}%`, background: PAYOUT_COLORS[k] }} />
                ))}
              </div>
              <div className="legend">
                {Object.entries(payouts).map(([k, v]) => (
                  <div key={k}><i style={{ background: PAYOUT_COLORS[k] }} />{k.replace("_", " ")}<span className="muted" style={{ marginLeft: ".4rem" }}>{Math.round((100 * v.n) / payoutTotal)}%</span><b>{v.n} · {kes(v.cents)}</b></div>
                ))}
              </div>
            </>
          ) : <p className="muted">No payouts yet. They appear here after the first weigh-in.</p>}
        </section>
      </div>

      <div className="grid">
        <Kpi label="Sales invoiced, 30 days" value={kes(st.sales_cents_30d)} hint={`${kes(st.unpaid_invoices_cents)} unpaid`} />
        <Kpi label="On the marketplace" value={kg(st.listed_kg)} hint={`${st.listed_batches ?? 0} batches, ${st.open_bids ?? 0} open bids`} />
        <Kpi label="EPR credits available" value={kg(st.credits_available_kg)} hint={`${kg(st.credits_sold_kg)} sold, ${st.certificates ?? 0} certificates`} />
        <Kpi label="Earnings to women" value={st.women_share_30d != null ? `${st.women_share_30d}%` : "—"} hint="share of collector pay, 30 days" />
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Top yards</h2><span className="spacer" /><Link href="/admin/orgs">All organizations</Link></div>
          <div className="scroll">
            <table>
              <thead><tr><th>Yard</th><th className="num">kg, 30 days</th><th className="num">Paid</th><th className="num">Collectors</th><th>Last intake</th></tr></thead>
              <tbody>
                {top.map((o) => (
                  <tr key={o.id}>
                    <td><Link className="row-link" href={`/admin/orgs/${o.id}`}>{o.name}</Link><div className="cell-sub">{o.county ?? "—"}</div></td>
                    <td className="num">{kg(o.kg_30d)}</td>
                    <td className="num">{kes(o.paid_cents_30d)}</td>
                    <td className="num">{o.collectors}</td>
                    <td>{when(o.last_intake)}</td>
                  </tr>
                ))}
                {!top.length && <tr><td colSpan={5} className="empty">No yards yet. Add your first organization to start.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <div className="card-head"><h2>Network</h2></div>
          <dl className="facts">
            {Object.entries(KIND_LABEL).map(([k, label]) => (
              <div key={k} style={{ display: "contents" }}><dt>{label}</dt><dd>{st.orgs_by_kind?.[k] ?? 0}</dd></div>
            ))}
            <dt>People with logins</dt><dd>{st.users ?? 0}</dd>
            <dt>SMS waiting</dt><dd>{st.sms_queued ?? 0}{st.sms_failed ? <span className="pill bad" style={{ marginLeft: ".5rem" }}>{st.sms_failed} failed</span> : null}</dd>
          </dl>
        </section>
      </div>
      <LiveFeed />
    </>
  );
}

