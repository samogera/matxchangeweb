import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, when } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function approve(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const res = await rpc("approve_payout", { p_payout: f.get("id") }, "Approved and queued for M-Pesa", "/finance/payouts");
  if (res?.ok) (await supabaseServer()).functions.invoke("payouts-dispatch").catch(() => {});
  return res;
}
async function retry(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("retry_payout", { p_payout: f.get("id") }, "Queued again", "/finance/payouts");
}

const SELECT = "id, amount_cents, phone, status, result_desc, mpesa_receipt, created_at, updated_at, attempts, collectors(full_name), collections(receipt_no)";

export default async function Payouts() {
  const me = await requirePortal("/finance");
  const db = await supabaseServer();
  const stuckBefore = new Date(Date.now() - 30 * 60_000).toISOString();
  const [{ data: pending }, { data: failed }, { data: stuck }, { data: recent }] = await Promise.all([
    db.from("payouts").select(SELECT).eq("org_id", me.org_id!).eq("status", "pending_approval").order("created_at"),
    db.from("payouts").select(SELECT).eq("org_id", me.org_id!).eq("status", "failed").order("updated_at", { ascending: false }),
    db.from("payouts").select(SELECT).eq("org_id", me.org_id!).eq("status", "processing").lt("updated_at", stuckBefore),
    db.from("payouts").select(SELECT).eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(50),
  ]);
  type P = NonNullable<typeof recent>[number];

  const Table = ({ rows, action }: { rows: P[] | null; action?: "approve" | "retry" }) => (
    <div className="card scroll">
      <table>
        <thead><tr><th>Receipt</th><th>Collector</th><th className="num">Amount</th><th>Status</th><th>Updated</th><th /></tr></thead>
        <tbody>
          {(rows ?? []).map((p) => (
            <tr key={p.id}>
              <td>{(p.collections as unknown as { receipt_no: string })?.receipt_no}</td>
              <td>{(p.collectors as unknown as { full_name: string })?.full_name}<div className="muted">{p.phone}</div></td>
              <td className="num">{kes(p.amount_cents)}</td>
              <td><Status s={p.status} /> <span className="muted">{p.mpesa_receipt ?? p.result_desc}</span></td>
              <td>{when(p.updated_at)}</td>
              <td>
                {action === "approve" && (
                  <ActionForm action={approve} submit="Approve"><input type="hidden" name="id" value={p.id} /></ActionForm>
                )}
                {action === "retry" && (
                  <ActionForm action={retry} submit="Retry" variant="secondary"><input type="hidden" name="id" value={p.id} /></ActionForm>
                )}
              </td>
            </tr>
          ))}
          {!rows?.length && <tr><td colSpan={6} className="muted">Nothing here.</td></tr>}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <h1>Payouts</h1>
      <h2>Waiting for approval</h2>
      <p className="muted">You cannot approve a payout for a receipt you weighed yourself.</p>
      <Table rows={pending} action="approve" />
      <h2>Failed</h2>
      <p className="muted">Check the reason (e.g. the number is not registered on M-Pesa) and fix the collector&apos;s M-Pesa number before retrying.</p>
      <Table rows={failed} action="retry" />
      {!!stuck?.length && (
        <>
          <h2>No answer from M-Pesa for over 30 minutes</h2>
          <p className="muted">Do not pay these again. Check the M-Pesa statement for the receipt reference first.</p>
          <Table rows={stuck} />
        </>
      )}
      <h2>Latest 50</h2>
      <Table rows={recent} />
    </>
  );
}
