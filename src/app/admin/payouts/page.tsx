import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Status from "@/components/Status";

export const metadata = { title: "Payouts" };
const TABS: [string, string][] = [["all", "All"], ["pending_approval", "Waiting approval"], ["queued", "Queued"], ["processing", "Processing"], ["paid", "Paid"], ["failed", "Failed"]];

export default async function Payouts({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requirePortal("/admin");
  const { s = "all" } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("payouts").select("id, amount_cents, phone, status, result_desc, mpesa_receipt, created_at, updated_at, organizations(name), collectors(full_name), collections(receipt_no)").order("created_at", { ascending: false }).limit(200);
  if (s !== "all") q = q.eq("status", s);
  const [{ data }, { data: stats }] = await Promise.all([q, db.rpc("admin_platform_stats")]);
  const p = ((stats ?? {}) as { payouts?: Record<string, { n: number; cents: number }> }).payouts ?? {};
  const rows = (data ?? []) as unknown as { id: string; amount_cents: number; phone: string; status: string; result_desc: string | null; mpesa_receipt: string | null; created_at: string; updated_at: string; organizations: { name: string }; collectors: { full_name: string }; collections: { receipt_no: string } }[];

  return (
    <>
      <PageHeader title="Payouts" description="Every M-Pesa payout across all yards." />
      <div className="grid">
        <Kpi lead label="Paid" value={kes(p.paid?.cents ?? 0)} hint={`${p.paid?.n ?? 0} payouts`} />
        <Kpi label="In the pipeline" value={kes((p.queued?.cents ?? 0) + (p.processing?.cents ?? 0))} hint={`${(p.queued?.n ?? 0) + (p.processing?.n ?? 0)} queued or processing`} />
        <Kpi label="Waiting approval" value={kes(p.pending_approval?.cents ?? 0)} hint={`${p.pending_approval?.n ?? 0} payouts`} />
        <Kpi label="Failed" value={p.failed?.n ?? 0} hint={kes(p.failed?.cents ?? 0)} />
      </div>
      <nav className="seg" aria-label="Status">
        {TABS.map(([k, l]) => <Link key={k} href={`/admin/payouts?s=${k}`} aria-current={k === s ? "page" : undefined}>{l}{k !== "all" && <span className="n">{p[k]?.n ?? 0}</span>}</Link>)}
      </nav>
      <section className="card">
        <div className="scroll"><table>
          <thead><tr><th>Collector</th><th>Yard</th><th>Receipt</th><th className="num">Amount</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><div className="cell-main">{r.collectors?.full_name}</div><div className="cell-sub">{r.phone}</div></td>
                <td>{r.organizations?.name}</td><td className="mono">{r.collections?.receipt_no}</td>
                <td className="num">{kes(r.amount_cents)}</td>
                <td><Status s={r.status} /><div className="cell-sub">{r.mpesa_receipt ?? r.result_desc ?? ""}</div></td>
                <td className="cell-sub">{when(r.updated_at)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="empty">No payouts here.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
