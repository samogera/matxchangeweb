import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi, { Delta } from "@/components/Kpi";
import BarChart from "@/components/BarChart";
import Donut, { PALETTE } from "@/components/Donut";
import PrintButton from "@/app/certificate/[id]/PrintButton";

export const metadata = { title: "Performance report" };

const RANGES: [string, string, number][] = [["30", "30 days", 30], ["90", "90 days", 90], ["365", "12 months", 365]];

export default async function Report({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const me = await requirePortal("/org");
  const { r = "30" } = await searchParams;
  const range = RANGES.find((x) => x[0] === r) ?? RANGES[0];
  const n = range[2];
  const db = await supabaseServer();
  const from = new Date(Date.now() - n * 864e5).toISOString();
  const prevFrom = new Date(Date.now() - 2 * n * 864e5).toISOString();
  const [{ data: lines }, { data: prevCols }, { data: impact }, { data: sales }, { data: trips }] = await Promise.all([
    db.from("collection_lines").select("weight_kg, amount_cents, materials(name), collections!inner(posted_at, status, collector_id)").eq("org_id", me.org_id!).gte("collections.posted_at", from).eq("collections.status", "posted"),
    db.from("collections").select("total_kg, total_cents").eq("org_id", me.org_id!).eq("status", "posted").gte("posted_at", prevFrom).lt("posted_at", from),
    db.from("v_impact").select("gender, kg, paid_to_collectors_cents, month").eq("org_id", me.org_id!).gte("month", from.slice(0, 10)),
    db.from("invoices").select("amount_cents, status").eq("org_id", me.org_id!).gte("created_at", from),
    db.from("trips").select("load_kg, status").eq("org_id", me.org_id!).gte("planned_at", from),
  ]);
  type L = { weight_kg: number; amount_cents: number; materials: { name: string }; collections: { posted_at: string; collector_id: string } };
  const ls = (lines ?? []) as unknown as L[];
  const totKg = ls.reduce((a, l) => a + Number(l.weight_kg), 0);
  const totPaid = ls.reduce((a, l) => a + Number(l.amount_cents), 0);
  const prevKg = (prevCols ?? []).reduce((a: number, c: { total_kg: number }) => a + Number(c.total_kg), 0);
  const prevPaid = (prevCols ?? []).reduce((a: number, c: { total_cents: number }) => a + Number(c.total_cents), 0);
  const collectors = new Set(ls.map((l) => l.collections.collector_id)).size;
  const byMat = new Map<string, number>();
  ls.forEach((l) => byMat.set(l.materials?.name ?? "Other", (byMat.get(l.materials?.name ?? "Other") ?? 0) + Number(l.weight_kg)));
  const matSlices = [...byMat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([label, value], i) => ({ label, value, color: PALETTE[i] }));
  const bucket = n > 90 ? 30 : n > 30 ? 7 : 1;
  const buckets = Array.from({ length: Math.ceil(n / bucket) }, (_, i) => new Date(Date.now() - (n - i * bucket - 1) * 864e5).toISOString().slice(0, 10));
  const series = buckets.map((start, i) => {
    const end = buckets[i + 1] ?? "9999";
    return { x: start, y: ls.filter((l) => l.collections.posted_at.slice(0, 10) >= start && l.collections.posted_at.slice(0, 10) < end).reduce((a, l) => a + Number(l.weight_kg), 0) };
  });
  const women = (impact ?? []).filter((x: { gender: string | null }) => x.gender === "female").reduce((a: number, x: { paid_to_collectors_cents: number }) => a + Number(x.paid_to_collectors_cents), 0);
  const allImpact = (impact ?? []).reduce((a: number, x: { paid_to_collectors_cents: number }) => a + Number(x.paid_to_collectors_cents), 0);
  const sold = (sales ?? []).reduce((a: number, s: { amount_cents: number }) => a + Number(s.amount_cents), 0);
  const moved = (trips ?? []).filter((t: { status: string }) => t.status === "delivered").reduce((a: number, t: { load_kg: number }) => a + Number(t.load_kg), 0);
  const top = matSlices[0];

  return (
    <>
      <PageHeader title="Performance report" description={`${me.org_name}, last ${range[1]}. Ready to share with your board, donors or NEMA.`}>
        <nav className="seg no-print" style={{ margin: 0 }} aria-label="Period">
          {RANGES.map(([k, l]) => <Link key={k} href={`/org/reports?r=${k}`} aria-current={k === range[0] ? "page" : undefined}>{l}</Link>)}
        </nav>
        <a className="btn secondary no-print" href={`/org/reports/export?r=${range[2]}`} download>Download Excel</a>
        <a className="btn secondary no-print" href="/api/export?dataset=receipts&format=csv" download>Receipts CSV</a>
        <a className="btn secondary no-print" href="/api/export?dataset=batches&format=csv" download>Batches CSV</a>
        <span className="no-print"><PrintButton /></span>
      </PageHeader>

      <div className="grid">
        <Kpi lead label="Material recovered" value={kg(totKg)} hint={<Delta now={totKg} before={prevKg} suffix="vs previous period" />} />
        <Kpi label="Paid to collectors" value={kes(totPaid)} hint={<Delta now={totPaid} before={prevPaid} suffix="vs previous period" />} />
        <Kpi label="Collectors earning" value={collectors} hint={allImpact ? `${Math.round((100 * women) / allImpact)}% of pay went to women` : undefined} />
        <Kpi label="Sales invoiced" value={kes(sold)} hint={`${kg(moved)} delivered by truck`} />
      </div>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>What happened</h2>
        <div className="insights">
          <div className="insight copper"><div className="k">Volume</div><div className="v">{kg(totKg)} recovered</div><p>{prevKg ? `${totKg >= prevKg ? "Up" : "Down"} ${Math.abs(Math.round(((totKg - prevKg) / prevKg) * 100))}% on the period before.` : "First period with data."}</p></div>
          <div className="insight"><div className="k">Top material</div><div className="v">{top ? top.label : "—"}</div><p>{top ? `${kg(top.value)}, ${Math.round((100 * top.value) / (totKg || 1))}% of everything received.` : "No intake yet."}</p></div>
          <div className="insight good"><div className="k">Livelihoods</div><div className="v">{kes(totPaid)} paid</div><p>to {collectors} collectors, averaging {collectors ? kes(Math.round(totPaid / collectors)) : "—"} each.</p></div>
          <div className="insight warn"><div className="k">Value chain</div><div className="v">{kg(moved)} delivered</div><p>to recyclers by your fleet, with {kes(sold)} invoiced.</p></div>
        </div>
      </section>

      <div className="split">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Intake over time</h2>
          <BarChart data={series} format={(v) => kg(v)} label={`Kilograms received per ${bucket === 1 ? "day" : bucket === 7 ? "week" : "month"}`} />
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>By material</h2>
          <Donut slices={matSlices} total={kg(totKg)} caption="recovered" format={(v) => kg(v)} />
        </section>
      </div>
    </>
  );
}
