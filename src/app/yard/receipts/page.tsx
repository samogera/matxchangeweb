import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function reverse(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("reverse_collection", { p_collection: f.get("id"), p_reason: f.get("reason") }, "Receipt reversed", "/yard/receipts");
}

export default async function Receipts() {
  const me = await requirePortal("/yard");
  const db = await supabaseServer();
  const { data } = await db
    .from("collections")
    .select("id, receipt_no, posted_at, total_kg, total_cents, status, collectors(full_name, phone), payouts(status, mpesa_receipt)")
    .eq("org_id", me.org_id!)
    .order("posted_at", { ascending: false })
    .limit(100);

  return (
    <>
      <h1>Receipts</h1>
      <div className="card scroll">
        <table>
          <thead><tr><th>Receipt</th><th>Time</th><th>Collector</th><th className="num">Weight</th><th className="num">Amount</th><th>Payout</th><th /></tr></thead>
          <tbody>
            {(data ?? []).map((c) => {
              const col = c.collectors as unknown as { full_name: string; phone: string };
              const po = (c.payouts as unknown as { status: string; mpesa_receipt: string | null }[])?.[0];
              return (
                <tr key={c.id}>
                  <td>{c.receipt_no} {c.status === "reversed" && <Status s="reversed" />}</td>
                  <td>{when(c.posted_at)}</td>
                  <td>{col?.full_name}<div className="muted">{col?.phone}</div></td>
                  <td className="num">{kg(c.total_kg)}</td>
                  <td className="num">{kes(c.total_cents)}</td>
                  <td><Status s={po?.status} /> <span className="muted">{po?.mpesa_receipt}</span></td>
                  <td>
                    {me.role === "org_admin" && c.status === "posted" && (!po || ["pending_approval", "queued", "failed"].includes(po.status)) && (
                      <ActionForm action={reverse} submit="Reverse" variant="danger" confirm="Reverse this receipt? Stock and payout will be cancelled.">
                        <input type="hidden" name="id" value={c.id} />
                        <input name="reason" placeholder="Reason" required />
                      </ActionForm>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
