import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kes } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function markPaid(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("mark_invoice_paid", { p_invoice: f.get("id"), p_ref: f.get("ref") }, "Marked paid", "/finance/invoices");
}

export default async function Invoices() {
  const me = await requirePortal("/finance");
  const db = await supabaseServer();
  const { data } = await db.from("invoices")
    .select("id, invoice_no, amount_cents, status, due_date, paid_at, payment_ref, sales_orders(order_no, customers(name))")
    .eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(100);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <header className="page-head">
        <div className="titles"><h1>Invoices</h1><p>Invoices for material you sold on MatXchange. To bill a business or anyone else for collection or services, create your own.</p></div>
        <div className="row" style={{ gap: ".5rem" }}><a className="btn secondary" href="/money/invoices">Your client invoices</a><a className="btn" href="/money/invoices/new">New invoice</a></div>
      </header>
      <div className="card scroll">
        <table>
          <thead><tr><th>Invoice</th><th>Customer</th><th className="num">Amount</th><th>Due</th><th>Status</th><th /></tr></thead>
          <tbody>
            {(data ?? []).map((i) => {
              const so = i.sales_orders as unknown as { order_no: string; customers: { name: string } };
              return (
                <tr key={i.id}>
                  <td>{i.invoice_no}<div className="muted">{so?.order_no}</div></td>
                  <td>{so?.customers?.name}</td>
                  <td className="num">{kes(i.amount_cents)}</td>
                  <td>{day(i.due_date)} {i.status === "unpaid" && i.due_date < today && <span className="pill bad">overdue</span>}</td>
                  <td><Status s={i.status} /> <span className="muted">{i.payment_ref}</span></td>
                  <td>
                    {i.status === "unpaid" && (
                      <ActionForm action={markPaid} submit="Mark paid">
                        <input type="hidden" name="id" value={i.id} />
                        <input name="ref" placeholder="M-Pesa / bank ref" required style={{ width: 150 }} />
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
