import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Status from "@/components/Status";

// A collector can sell to several yards; RLS returns only their own records from each.
export default async function MyEarnings() {
  await requirePortal("/me");
  const db = await supabaseServer();
  const { data: receipts } = await db
    .from("collections")
    .select("id, receipt_no, posted_at, total_kg, total_cents, status, organizations(name), payouts(status, mpesa_receipt), collection_lines(weight_kg, materials(name))")
    .order("posted_at", { ascending: false })
    .limit(100);

  const posted = (receipts ?? []).filter((r) => r.status === "posted");
  const totalKg = posted.reduce((s, r) => s + Number(r.total_kg), 0);
  const totalPaid = posted.reduce((s, r) => {
    const po = (r.payouts as unknown as { status: string }[])?.[0];
    return s + (po?.status === "paid" ? Number(r.total_cents) : 0);
  }, 0);

  return (
    <>
      <h1>My earnings</h1>
      <div className="grid">
        <div className="card stat"><div className="label">Paid to you</div><div className="value">{kes(totalPaid)}</div></div>
        <div className="card stat"><div className="label">Waste you kept out of dumps</div><div className="value">{kg(totalKg)}</div></div>
        <div className="card stat"><div className="label">Visits</div><div className="value">{posted.length}</div></div>
      </div>
      <h2>Receipts</h2>
      {(receipts ?? []).map((r) => {
        const po = (r.payouts as unknown as { status: string; mpesa_receipt: string | null }[])?.[0];
        const lines = r.collection_lines as unknown as { weight_kg: number; materials: { name: string } }[];
        return (
          <div key={r.id} className="card">
            <div className="row">
              <b>{kes(r.total_cents)}</b>
              <span className="muted">{(r.organizations as unknown as { name: string })?.name} · {when(r.posted_at)}</span>
              <span className="spacer" />
              {r.status === "reversed" ? <Status s="reversed" /> : <Status s={po?.status} />}
            </div>
            <div className="muted" style={{ marginTop: ".35rem" }}>
              {lines.map((l) => `${l.materials.name} ${kg(l.weight_kg)}`).join(" · ")}
            </div>
            <div className="muted">Receipt {r.receipt_no}{po?.mpesa_receipt ? ` · M-Pesa ${po.mpesa_receipt}` : ""}</div>
          </div>
        );
      })}
      {!receipts?.length && <p className="muted">No receipts yet. Your receipts appear here after you sell at a MatXchange yard with this phone number.</p>}
    </>
  );
}
