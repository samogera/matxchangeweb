import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kg } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function close(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("close_batch", { p_batch: f.get("id") }, "Batch closed", "/yard/batches");
}

async function dispatch(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("dispatch_order", { p_order: f.get("id"), p_out_kg: Number(f.get("out_kg")), p_vehicle: f.get("vehicle") || null },
    "Dispatched; invoice raised", "/yard/batches");
}

export default async function Batches() {
  const me = await requirePortal("/yard");
  const db = await supabaseServer();
  const [{ data: batches }, { data: orders }, { data: stock }] = await Promise.all([
    db.from("batches").select("id, code, status, weight_kg, opened_at, materials(name)").eq("org_id", me.org_id!)
      .in("status", ["open", "closed", "listed", "sold"]).order("opened_at", { ascending: false }),
    db.from("sales_orders").select("id, order_no, customers(name), sales_order_lines(qty_kg, batches(code))")
      .eq("org_id", me.org_id!).eq("status", "confirmed"),
    db.from("v_stock").select("material, on_hand_kg").eq("org_id", me.org_id!).gt("on_hand_kg", 0).order("material"),
  ]);

  return (
    <>
      <h1>Batches and stock</h1>
      <div className="grid">
        {(stock ?? []).map((s) => (
          <div key={s.material} className="card stat"><div className="label">{s.material}</div><div className="value">{kg(s.on_hand_kg)}</div></div>
        ))}
      </div>

      {!!orders?.length && (
        <>
          <h2>Ready to dispatch</h2>
          <div className="card scroll">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Batch</th><th className="num">Sold kg</th><th>Out-weight</th></tr></thead>
              <tbody>
                {orders.map((o) => {
                  const l = (o.sales_order_lines as unknown as { qty_kg: number; batches: { code: string } }[])[0];
                  return (
                    <tr key={o.id}>
                      <td>{o.order_no}</td>
                      <td>{(o.customers as unknown as { name: string })?.name}</td>
                      <td>{l?.batches?.code}</td>
                      <td className="num">{kg(l?.qty_kg)}</td>
                      <td>
                        <ActionForm action={dispatch} submit="Dispatch">
                          <input type="hidden" name="id" value={o.id} />
                          <input name="out_kg" inputMode="decimal" placeholder="kg on truck" required style={{ width: 110 }} />
                          <input name="vehicle" placeholder="Vehicle reg" style={{ width: 110 }} />
                        </ActionForm>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2>Batches</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Batch</th><th>Material</th><th className="num">Weight</th><th>Opened</th><th>Status</th><th /></tr></thead>
          <tbody>
            {(batches ?? []).map((b) => (
              <tr key={b.id}>
                <td>{b.code}</td>
                <td>{(b.materials as unknown as { name: string })?.name}</td>
                <td className="num">{kg(b.weight_kg)}</td>
                <td>{day(b.opened_at)}</td>
                <td><Status s={b.status} /></td>
                <td>
                  {b.status === "open" && Number(b.weight_kg) > 0 && (
                    <ActionForm action={close} submit="Close batch" variant="secondary" confirm="Close this batch? New intake will start a fresh batch.">
                      <input type="hidden" name="id" value={b.id} />
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
