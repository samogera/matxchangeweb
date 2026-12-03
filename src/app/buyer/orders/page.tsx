import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kesPerKg, kg, when } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";
import { payOrderInvoice } from "@/app/pay/actions";

async function confirm(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("confirm_delivery", { p_order: f.get("id"), p_delivered_kg: Number(f.get("kg")) }, "Delivery confirmed", "/buyer/orders");
}

export default async function Orders() {
  const me = await requirePortal("/buyer");
  const db = await supabaseServer();
  const [{ data: orders }, { data: bids }] = await Promise.all([
    db.from("sales_orders")
      .select("id, order_no, status, dispatched_kg, delivered_kg, vehicle_reg, created_at, dispatched_at, organizations!sales_orders_org_id_fkey(name), sales_order_lines(cents_per_kg, batches(code)), invoices(id, invoice_no, amount_cents, status, due_date)")
      .eq("buyer_org_id", me.org_id!).order("created_at", { ascending: false }),
    db.from("bids").select("id, cents_per_kg, status, created_at, batches(code)").eq("buyer_org_id", me.org_id!)
      .order("created_at", { ascending: false }).limit(30),
  ]);

  return (
    <>
      <h1>My orders</h1>
      <div className="card scroll">
        <table>
          <thead><tr><th>Order</th><th>Seller</th><th>Status</th><th className="num">Dispatched</th><th>Invoice</th><th>Receive</th></tr></thead>
          <tbody>
            {(orders ?? []).map((o) => {
              const l = (o.sales_order_lines as unknown as { cents_per_kg: number; batches: { code: string } }[])[0];
              const inv = (o.invoices as unknown as { id: string; invoice_no: string; amount_cents: number; status: string }[])?.[0];
              return (
                <tr key={o.id}>
                  <td>{o.order_no}<div className="muted">{l?.batches?.code} · {kesPerKg(l?.cents_per_kg)}</div></td>
                  <td>{(o.organizations as unknown as { name: string })?.name}</td>
                  <td><Status s={o.status} /></td>
                  <td className="num">{kg(o.dispatched_kg)}<div className="muted">{o.vehicle_reg} {when(o.dispatched_at)}</div></td>
                  <td>{inv ? <>{inv.invoice_no} · {kes(inv.amount_cents)} <Status s={inv.status} />
                    {inv.status === "unpaid" && ["buyer", "org_admin", "finance"].includes(me.role) && (
                      <ActionForm action={payOrderInvoice} submit={`Pay ${kes(inv.amount_cents)}`} className="pay-inline"><input type="hidden" name="id" value={inv.id} /></ActionForm>
                    )}</> : "—"}</td>
                  <td>
                    {o.status === "dispatched" && (
                      <ActionForm action={confirm} submit="Confirm received">
                        <input type="hidden" name="id" value={o.id} />
                        <input name="kg" inputMode="decimal" placeholder="kg on your weighbridge" required style={{ width: 160 }} />
                      </ActionForm>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2>My bids</h2>
      <div className="card">
        <table>
          <tbody>
            {(bids ?? []).map((b) => (
              <tr key={b.id}><td>{(b.batches as unknown as { code: string })?.code}</td><td>{kesPerKg(b.cents_per_kg)}</td><td><Status s={b.status} /></td><td>{when(b.created_at)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
