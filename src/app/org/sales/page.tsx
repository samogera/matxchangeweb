import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kesPerKg, kg, toCents, when } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";
import Link from "next/link";
import { addLotPhotos, removeLotPhoto } from "./actions";
import { photoUrl } from "@/components/market/data";

async function list(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("list_batch", { p_batch: f.get("id"), p_ask_cents_per_kg: toCents(f.get("ask")) }, "Listed on the marketplace", "/org/sales");
}
async function accept(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("accept_bid", { p_bid: f.get("id") }, "Bid accepted; sales order created", "/org/sales");
}
async function directSale(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("create_direct_sale", { p_batch: f.get("batch"), p_customer: f.get("customer"), p_cents_per_kg: toCents(f.get("price")) },
    "Sales order created", "/org/sales");
}
async function confirmDelivery(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("confirm_delivery", { p_order: f.get("id"), p_delivered_kg: Number(f.get("kg")) },
    "Delivery confirmed; EPR credit created where eligible", "/org/sales");
}
async function addCustomer(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("customers").insert({
    org_id: f.get("org_id"), name: f.get("name"), phone: f.get("phone") || null, kra_pin: f.get("kra_pin") || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/org/sales");
  return { ok: "Customer added" };
}

export default async function Sales() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const [{ data: batches }, { data: bids }, { data: orders }, { data: customers }] = await Promise.all([
    db.from("batches").select("id, code, status, weight_kg, ask_cents_per_kg, photos, description, materials(name)").eq("org_id", me.org_id!)
      .in("status", ["closed", "listed"]).order("closed_at"),
    db.from("bids").select("id, batch_id, cents_per_kg, note, created_at, organizations!bids_buyer_org_id_fkey(name)")
      .eq("seller_org_id", me.org_id!).eq("status", "open").order("cents_per_kg", { ascending: false }),
    db.from("sales_orders").select("id, order_no, status, dispatched_kg, delivered_kg, buyer_org_id, created_at, customers(name), invoices(invoice_no, amount_cents, status)")
      .eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(50),
    db.from("customers").select("id, name").eq("org_id", me.org_id!).order("name"),
  ]);
  const bidsBy = new Map<string, typeof bids>();
  for (const b of bids ?? []) bidsBy.set(b.batch_id, [...(bidsBy.get(b.batch_id) ?? []), b]);

  return (
    <>
      <header className="page-head">
        <div className="titles"><h1>Sales and marketplace</h1><p>List closed batches, answer offers and see how buyers find you.</p></div>
        <Link className="btn secondary" href="/org/market">View the marketplace as a buyer</Link>
      </header>

      <h2>Closed batches</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Batch</th><th className="num">Weight</th><th>Status</th><th>Bids</th><th>Sell</th></tr></thead>
          <tbody>
            {(batches ?? []).map((b) => (
              <tr key={b.id}>
                <td>{b.code}<div className="muted">{(b.materials as unknown as { name: string })?.name}</div></td>
                <td className="num">{kg(b.weight_kg)}</td>
                <td><Status s={b.status} />{b.ask_cents_per_kg && <div className="muted">ask {kesPerKg(b.ask_cents_per_kg)}</div>}</td>
                <td>
                  {(bidsBy.get(b.id) ?? []).map((bd) => (
                    <div key={bd.id} className="row" style={{ marginBottom: ".4rem" }}>
                      <span><b>{kesPerKg(bd.cents_per_kg)}</b> · {(bd.organizations as unknown as { name: string })?.name}
                        <span className="muted"> ≈ {kes(Math.round(Number(b.weight_kg) * bd.cents_per_kg))}</span></span>
                      <ActionForm action={accept} submit="Accept" confirm="Accept this bid? All other bids are rejected.">
                        <input type="hidden" name="id" value={bd.id} />
                      </ActionForm>
                    </div>
                  ))}
                  {!bidsBy.get(b.id)?.length && <span className="muted">none</span>}
                </td>
                <td>
                  <ActionForm action={list} submit={b.status === "listed" ? "Update ask" : "List on marketplace"} variant="secondary">
                    <input type="hidden" name="id" value={b.id} />
                    <input name="ask" inputMode="decimal" placeholder="Ask KES/kg" style={{ width: 110 }} />
                  </ActionForm>
                  <ActionForm action={directSale} submit="Direct sale" variant="secondary">
                    <input type="hidden" name="batch" value={b.id} />
                    <select name="customer" required defaultValue="">
                      <option value="" disabled>Customer…</option>
                      {(customers ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input name="price" inputMode="decimal" placeholder="KES/kg" required style={{ width: 90 }} />
                  </ActionForm>
                </td>
              </tr>
            ))}
            {!batches?.length && <tr><td colSpan={5} className="muted">Close a batch in Yard → Batches to sell it.</td></tr>}
          </tbody>
        </table>
      </div>

      <h2>Photos and descriptions</h2>
      <p className="muted" style={{ marginTop: 0 }}>Up to 4 photos per lot, JPG, PNG or WebP, 5 MB each. Show the bales or bags clearly in daylight. Lots with photos get more offers.</p>
      <div className="lp-grid">
        {(batches ?? []).map((b) => {
          const photos = (b.photos ?? []) as string[];
          return (
            <section key={b.id} className="card lp-card" id={`lot-${b.id}`}>
              <div className="card-head"><h3>{(b.materials as unknown as { name: string })?.name} <span className="muted">· {b.code}</span></h3><span className="spacer" />{b.status === "listed" && <Link href={`/org/market/${b.id}`}>See as a buyer</Link>}</div>
              <div className="lp-photos">
                {photos.map((p) => (
                  <figure key={p}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl(p)} alt="" loading="lazy" />
                    <ActionForm action={removeLotPhoto} submit="Remove" variant="danger"><input type="hidden" name="id" value={b.id} /><input type="hidden" name="path" value={p} /></ActionForm>
                  </figure>
                ))}
                {Array.from({ length: Math.max(0, 4 - photos.length) }, (_, i) => <span key={i} className="lp-empty" aria-hidden="true" />)}
              </div>
              <ActionForm action={addLotPhotos} submit="Save" className="grid-form one">
                <input type="hidden" name="id" value={b.id} />
                {photos.length < 4 && <label>Add photos ({4 - photos.length} left)<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple /></label>}
                <label>Description <span className="opt">optional</span><textarea name="description" rows={2} maxLength={400} defaultValue={b.description ?? ""} placeholder="e.g. Clear PET, baled 60 kg, caps removed, dry" /></label>
              </ActionForm>
            </section>
          );
        })}
      </div>

      <h2>Orders</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th className="num">Out / delivered</th><th>Invoice</th><th /></tr></thead>
          <tbody>
            {(orders ?? []).map((o) => {
              const inv = (o.invoices as unknown as { invoice_no: string; amount_cents: number; status: string }[])?.[0];
              return (
                <tr key={o.id}>
                  <td>{o.order_no}<div className="muted">{when(o.created_at)}</div></td>
                  <td>{(o.customers as unknown as { name: string })?.name}</td>
                  <td><Status s={o.status} /></td>
                  <td className="num">{kg(o.dispatched_kg)} / {kg(o.delivered_kg)}</td>
                  <td>{inv ? <>{inv.invoice_no} · {kes(inv.amount_cents)} <Status s={inv.status} /></> : "—"}</td>
                  <td>
                    {o.status === "dispatched" && !o.buyer_org_id && (
                      <ActionForm action={confirmDelivery} submit="Confirm delivery">
                        <input type="hidden" name="id" value={o.id} />
                        <input name="kg" inputMode="decimal" placeholder="kg on recycler ticket" required style={{ width: 150 }} />
                      </ActionForm>
                    )}
                    {o.status === "dispatched" && o.buyer_org_id && <span className="muted">buyer confirms receipt</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2>Add an off-platform customer</h2>
      <div className="card">
        <ActionForm action={addCustomer} submit="Add customer">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Name<input name="name" required /></label>
          <label>Phone<input name="phone" /></label>
          <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" /></label>
        </ActionForm>
      </div>
    </>
  );
}
