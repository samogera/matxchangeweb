import PickupEvidence from "@/components/PickupEvidence";
import WeighInEvidence from "@/components/WeighInEvidence";
import RecordActivity from "@/components/RecordActivity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import ActionForm from "@/components/ActionForm";
import ReceiptSlip, { type ReceiptData } from "@/components/receipt/ReceiptSlip";
import ShareReceipt from "@/components/receipt/ShareReceipt";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Receipt" };

async function reverse(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("reverse_collection", { p_collection: f.get("id"), p_reason: f.get("reason") }, "Receipt reversed", `/yard/receipts/${f.get("id")}`);
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePortal("/yard");
  const { id } = await params;
  const db = await supabaseServer();
  const { data: c } = await db.from("collections")
    .select("id, receipt_no, posted_at, captured_at, total_kg, total_cents, status, reversal_reason, organizations(name), sites(name), collectors(full_name, phone), payouts(status, mpesa_receipt), collection_lines(weight_kg, unit_cents_per_kg, amount_cents, reading_id, materials(name))")
    .eq("id", id).maybeSingle();
  if (!c) return notFound();
  type L = { weight_kg: number; unit_cents_per_kg: number; amount_cents: number; reading_id: string | null; materials: { name: string } | null };
  const po = Array.isArray(c.payouts) ? c.payouts[0] : (c.payouts as unknown as { status: string; mpesa_receipt: string | null } | null);
  const col = c.collectors as unknown as { full_name: string; phone: string } | null;
  const r: ReceiptData = {
    receipt_no: c.receipt_no, at: c.posted_at ?? c.captured_at, org: (c.organizations as unknown as { name: string } | null)?.name ?? "MatXchange yard",
    site: (c.sites as unknown as { name: string } | null)?.name, collector: col?.full_name ?? "Collector", phone: col?.phone,
    lines: ((c.collection_lines ?? []) as unknown as L[]).map((l) => ({ material: l.materials?.name ?? "Material", weight_kg: Number(l.weight_kg), unit_cents: Number(l.unit_cents_per_kg), amount_cents: Number(l.amount_cents), manual: !l.reading_id })),
    total_kg: Number(c.total_kg), total_cents: Number(c.total_cents), payout: po?.status ?? null, mpesa: po?.mpesa_receipt ?? null, reversed: c.status === "reversed",
  };
  const canReverse = me.role === "org_admin" && c.status === "posted" && (!po || ["pending_approval", "queued", "failed"].includes(po.status));
  return (
    <>
      <div className="crumbs no-print"><Link href="/yard/receipts">Receipts</Link><span>›</span><span>{c.receipt_no}</span></div>
      <div className="wi-done-body">
        <ReceiptSlip r={r} />
        <div className="wi-done-side">
          <h2 style={{ margin: 0 }}>Keep or send this receipt</h2>
          <p className="muted" style={{ margin: 0 }}>PDF opens the print window: choose Save as PDF. WhatsApp and SMS open with the collector&apos;s number filled in.</p>
          <ShareReceipt r={r} />
          {c.status === "reversed" && <p className="msg err">Reversed{c.reversal_reason ? `: ${c.reversal_reason}` : ""}.</p>}
          {canReverse && (
            <details className="card subtle no-print">
              <summary>Reverse this receipt</summary>
              <ActionForm action={reverse} submit="Reverse receipt" variant="danger" confirm="Reverse this receipt? Stock and payout will be cancelled." className="grid-form one">
                <input type="hidden" name="id" value={c.id} />
                <label>Reason<input name="reason" required placeholder="e.g. Wrong material picked" /></label>
              </ActionForm>
            </details>
          )}
        </div>
      </div>
      <WeighInEvidence collectionId={id} />
      <PickupEvidence collectionId={id} />
      <RecordActivity id={id} />
    </>
  );
}
