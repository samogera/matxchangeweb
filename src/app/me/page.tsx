import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Status from "@/components/Status";

export const metadata = { title: "My earnings" };

// A collector can sell to several yards; RLS returns only their own records from each.
export default async function MyEarnings() {
  const me = await requirePortal("/me");
  const db = await supabaseServer();
  const [{ data: receipts }, { data: profile }] = await Promise.all([
    db.from("collections")
      .select("id, receipt_no, posted_at, total_kg, total_cents, status, organizations(name), payouts(status, mpesa_receipt), collection_lines(weight_kg, amount_cents, materials(name))")
      .order("posted_at", { ascending: false }).limit(100),
    db.from("collectors").select("payout_method, mpesa_phone, phone, bank_name, bank_account_last4").limit(1).maybeSingle(),
  ]);
  type R = { id: string; receipt_no: string; posted_at: string; total_kg: number; total_cents: number; status: string; organizations: { name: string };
    payouts: { status: string; mpesa_receipt: string | null }[]; collection_lines: { weight_kg: number; amount_cents: number; materials: { name: string } }[] };
  const rs = (receipts ?? []) as unknown as R[];
  const posted = rs.filter((r) => r.status === "posted");
  const paid = posted.filter((r) => r.payouts?.[0]?.status === "paid").reduce((a, r) => a + Number(r.total_cents), 0);
  const waiting = posted.filter((r) => r.payouts?.[0] && r.payouts[0].status !== "paid" && r.payouts[0].status !== "cancelled").reduce((a, r) => a + Number(r.total_cents), 0);
  const month = posted.filter((r) => Date.parse(r.posted_at) > Date.now() - 30 * 864e5);
  const byMat = new Map<string, { kg: number; cents: number }>();
  posted.forEach((r) => r.collection_lines.forEach((l) => {
    const k = l.materials?.name ?? "Other"; const v = byMat.get(k) ?? { kg: 0, cents: 0 };
    byMat.set(k, { kg: v.kg + Number(l.weight_kg), cents: v.cents + Number(l.amount_cents) });
  }));
  const mats = [...byMat.entries()].sort((a, b) => b[1].cents - a[1].cents);
  const maxC = Math.max(1, ...mats.map(([, v]) => v.cents));
  const totalKg = posted.reduce((a, r) => a + Number(r.total_kg), 0);
  const whole = Math.trunc(paid / 100).toLocaleString("en-KE");

  return (
    <>
      <Greeting name={me.full_name} description="Your earnings from every yard you sell to.">
        <Link className="btn secondary" href="/reports/new">Report waste</Link>
      </Greeting>
      <div className="split">
        <div className="wallet">
          <div className="label">Paid to you</div>
          <div className="big">KES {whole}</div>
          <div className="chips2">
            <div><span className="label">This month</span><b>{kes(month.reduce((a, r) => a + Number(r.total_cents), 0))}</b></div>
            <div><span className="label">On the way</span><b>{kes(waiting)}</b></div>
            <div><span className="label">Recovered</span><b>{kg(totalKg)}</b></div>
          </div>
          <p className="label" style={{ margin: "1rem 0 0", fontSize: "var(--step--1)" }}>
            Paid by {profile?.payout_method === "bank" ? `${profile.bank_name ?? "bank"} •••• ${profile.bank_account_last4 ?? ""}` : `M-Pesa ${profile?.mpesa_phone ?? profile?.phone ?? ""}`}
          </p>
        </div>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>What earns you the most</h2>
          <div className="bars">
            {mats.slice(0, 6).map(([name, v]) => (
              <div key={name} className="b">
                <div className="row1"><span>{name}</span><b>{kes(v.cents)}</b></div>
                <div className="rail"><span style={{ width: `${(100 * v.cents) / maxC}%` }} /></div>
                <span className="cell-sub">{kg(v.kg)}</span>
              </div>
            ))}
            {!mats.length && <p className="muted">Sell at a MatXchange yard and your earnings by material show here.</p>}
          </div>
        </section>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Transactions</h2>
        <div className="scroll"><table>
          <thead><tr><th>Yard</th><th>Materials</th><th className="num">Weight</th><th>Status</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {rs.map((r) => (
              <tr key={r.id}>
                <td><div className="cell-main">{r.organizations?.name}</div><div className="cell-sub">{when(r.posted_at)} · {r.receipt_no}</div></td>
                <td>{r.collection_lines.map((l) => l.materials?.name).join(", ")}</td>
                <td className="num">{kg(r.total_kg)}</td>
                <td>{r.status === "reversed" ? <Status s="reversed" /> : <Status s={r.payouts?.[0]?.status} />}<div className="cell-sub mono">{r.payouts?.[0]?.mpesa_receipt ?? ""}</div></td>
                <td className="num" style={{ fontWeight: 700, color: r.payouts?.[0]?.status === "paid" ? "var(--good)" : "var(--ink)" }}>+{kes(r.total_cents)}</td>
              </tr>
            ))}
            {!rs.length && <tr><td colSpan={5} className="empty">No receipts yet. Your receipts appear here after you sell at a MatXchange yard with this phone number.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
