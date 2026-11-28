import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kesPerKg, kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Status from "@/components/Status";

export const metadata = { title: "Marketplace" };

export default async function Market() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const [{ data: listed }, { data: bids }, { data: orders }] = await Promise.all([
    db.from("batches").select("id, code, weight_kg, ask_cents_per_kg, listed_at, materials(name), organizations(name)").eq("status", "listed").order("listed_at", { ascending: false }),
    db.from("bids").select("id, batch_id, cents_per_kg, status, created_at, buyer:organizations!bids_buyer_org_id_fkey(name), batches(code)").order("created_at", { ascending: false }).limit(50),
    db.from("sales_orders").select("id, order_no, status, dispatched_kg, delivered_kg, created_at, seller:organizations!sales_orders_org_id_fkey(name), customers(name), invoices(amount_cents, status)").order("created_at", { ascending: false }).limit(50),
  ]);
  type L = { id: string; code: string; weight_kg: number; ask_cents_per_kg: number | null; listed_at: string; materials: { name: string }; organizations: { name: string } };
  const ls = (listed ?? []) as unknown as L[];
  const gmv = ((orders ?? []) as unknown as { invoices: { amount_cents: number }[] }[]).reduce((a, o) => a + (o.invoices?.[0]?.amount_cents ?? 0), 0);

  return (
    <>
      <PageHeader title="Marketplace" description="Batches listed for sale, bids from recyclers and the orders they became." />
      <div className="grid">
        <Kpi lead label="Listed now" value={kg(ls.reduce((a, b) => a + Number(b.weight_kg), 0))} hint={`${ls.length} batches`} />
        <Kpi label="Open bids" value={(bids ?? []).filter((b: { status: string }) => b.status === "open").length} />
        <Kpi label="Orders" value={orders?.length ?? 0} hint="latest 50" />
        <Kpi label="Invoiced" value={kes(gmv)} hint="on those orders" />
      </div>
      <div className="split even">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Listed batches</h2>
          <div className="scroll"><table>
            <thead><tr><th>Batch</th><th>Seller</th><th className="num">Weight</th><th>Ask</th></tr></thead>
            <tbody>
              {ls.map((b) => <tr key={b.id}><td><div className="cell-main">{b.code}</div><div className="cell-sub">{b.materials?.name} · {when(b.listed_at)}</div></td><td>{b.organizations?.name}</td><td className="num">{kg(b.weight_kg)}</td><td>{kesPerKg(b.ask_cents_per_kg)}</td></tr>)}
              {!ls.length && <tr><td colSpan={4} className="empty">Nothing listed.</td></tr>}
            </tbody>
          </table></div>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Latest bids</h2>
          <div className="scroll"><table>
            <thead><tr><th>Batch</th><th>Buyer</th><th>Bid</th><th>Status</th></tr></thead>
            <tbody>
              {((bids ?? []) as unknown as { id: string; cents_per_kg: number; status: string; buyer: { name: string }; batches: { code: string } }[]).map((b) => (
                <tr key={b.id}><td className="mono">{b.batches?.code}</td><td>{b.buyer?.name}</td><td>{kesPerKg(b.cents_per_kg)}</td><td><Status s={b.status} /></td></tr>
              ))}
              {!bids?.length && <tr><td colSpan={4} className="empty">No bids yet.</td></tr>}
            </tbody>
          </table></div>
        </section>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Orders</h2>
        <div className="scroll"><table>
          <thead><tr><th>Order</th><th>Seller</th><th>Buyer</th><th className="num">Out / delivered</th><th>Status</th><th className="num">Invoice</th></tr></thead>
          <tbody>
            {((orders ?? []) as unknown as { id: string; order_no: string; status: string; dispatched_kg: number | null; delivered_kg: number | null; created_at: string; seller: { name: string }; customers: { name: string }; invoices: { amount_cents: number; status: string }[] }[]).map((o) => (
              <tr key={o.id}><td><div className="cell-main">{o.order_no}</div><div className="cell-sub">{when(o.created_at)}</div></td><td>{o.seller?.name}</td><td>{o.customers?.name}</td>
                <td className="num">{kg(o.dispatched_kg)} / {kg(o.delivered_kg)}</td><td><Status s={o.status} /></td>
                <td className="num">{o.invoices?.[0] ? <>{kes(o.invoices[0].amount_cents)} <Status s={o.invoices[0].status} /></> : "—"}</td></tr>
            ))}
            {!orders?.length && <tr><td colSpan={6} className="empty">No orders yet.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
