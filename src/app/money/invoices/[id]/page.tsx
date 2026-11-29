import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import ActionForm from "@/components/ActionForm";
import InvoiceShare from "./InvoiceShare";
import { logoUrl } from "@/lib/logo";
import { setInvoiceStatus, setInvoiceStyle } from "../actions";

export const metadata = { title: "Invoice" };

type Item = { description: string; qty: number; unit_cents: number };
const money = (c: number) => `KES ${(c / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const d = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" }) : "—");

export default async function Invoice({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePortal("/money");
  const { id } = await params;
  const db = await supabaseServer();
  const { data: i } = await db.from("client_invoices").select("*").eq("id", id).maybeSingle();
  if (!i) return notFound();
  const [{ data: org }, { data: pms }] = await Promise.all([
    db.from("organizations").select("name, phone, email, kra_pin, county, logo_path, contact_name, address, website, brs_no").eq("id", i.org_id).single(),
    db.from("payment_methods").select("kind, label, provider, holder_name, last4, shortcode, branch, is_default").eq("org_id", i.org_id).eq("active", true).order("is_default", { ascending: false }),
  ]);
  const items = (i.items ?? []) as Item[];
  type PM = { kind: string; label: string; provider: string | null; holder_name: string | null; last4: string | null; shortcode: string | null; branch: string | null };
  const pay = ((pms ?? []) as PM[]).filter((p) => p.kind === "mpesa" || p.kind === "bank").slice(0, 2);
  const text = [`Invoice ${i.number} from ${org?.name}`, `To: ${i.bill_to_name}`, ...items.map((x) => `${x.description}: ${x.qty} x ${money(x.unit_cents)}`), `Total: ${money(i.total_cents)}`, i.due_on ? `Due ${d(i.due_on)}` : ""].filter(Boolean).join("\n");
  const late = i.status === "sent" && i.due_on && i.due_on < new Date().toISOString().slice(0, 10);
  const initials = (org?.name ?? "?").split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();
  const logo = org?.logo_path
    ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="iv-logo" src={logoUrl(org.logo_path)} alt={`${org.name} logo`} />
    : <span className="iv-logo-txt">{initials}</span>;
  const fromLines = [org?.address, org?.county, org?.phone ? `+${org.phone.replace(/^\+/, "")}` : null, org?.email, org?.website, org?.kra_pin ? `KRA PIN ${org.kra_pin}` : null, org?.brs_no ? `Reg. ${org.brs_no}` : null].filter(Boolean) as string[];
  const toLines = [i.bill_to_name, i.bill_to_address, i.bill_to_phone, i.bill_to_email].filter(Boolean) as string[];
  const payLines = [...pay.map((p) => p.kind === "mpesa" ? `M-Pesa ${p.shortcode ? `Paybill/Till ${p.shortcode}` : p.label}` : `${p.provider ?? p.label}${p.branch ? `, ${p.branch}` : ""}${p.last4 ? `, account ending ${p.last4}` : ""}`), `Reference ${i.number}`];

  return (
    <>
      <div className="crumbs no-print"><Link href="/money/invoices">Client invoices</Link><span>›</span><span>{i.number}</span></div>
      <div className="iv-wrap">
        {i.style === "classic" ? (
          <article className="ivc" id="receipt-slip">
            <header className="ivc-top">
              <div className="ivc-from">
                {logo}
                <b>{org?.name}</b>
                {fromLines.map((x) => <span key={x}>{x}</span>)}
              </div>
              <div className="ivc-right">
                <h1>INVOICE</h1>
                <table className="ivc-box"><thead><tr><th>Invoice #</th><th>Date</th></tr></thead><tbody><tr><td>{i.number}</td><td>{d(i.issued_on)}</td></tr></tbody></table>
                {i.due_on && <p className="ivc-due">Due {d(i.due_on)}</p>}
              </div>
            </header>
            <section className="ivc-bill"><h3>Bill to</h3>{toLines.map((x) => <span key={x}>{x}</span>)}</section>
            <table className="ivc-items">
              <thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
              <tbody>
                {items.map((x, n) => <tr key={n}><td>{x.description}</td><td>{x.qty}</td><td>{money(x.unit_cents)}</td><td>{money(Math.round(x.qty * x.unit_cents))}</td></tr>)}
                {Array.from({ length: Math.max(0, 6 - items.length) }, (_, n) => <tr key={`e${n}`} className="ivc-empty"><td /><td /><td /><td /></tr>)}
              </tbody>
              <tfoot>
                {Number(i.tax_pct) > 0 && <tr className="ivc-sub"><td colSpan={2} /><td>Tax ({Number(i.tax_pct)}%)</td><td>{money(i.tax_cents)}</td></tr>}
                <tr className="ivc-total"><td colSpan={2}><em>Thank you for your business!</em></td><td><b>TOTAL</b></td><td><b>{money(i.total_cents)}</b></td></tr>
              </tfoot>
            </table>
            {i.status === "paid" && <p className="ivc-paid">PAID {d(i.paid_on)}</p>}
            <section className="ivc-pay"><h3>How to pay</h3>{payLines.map((x) => <span key={x}>{x}</span>)}{i.notes && <p>{i.notes}</p>}</section>
            <footer className="ivc-foot">If you have any questions about this invoice, contact {org?.contact_name ?? org?.name}{org?.phone ? `, +${org.phone.replace(/^\+/, "")}` : ""}{org?.email ? `, ${org.email}` : ""}.<small>Made with MatXchange · matxchange.co.ke</small></footer>
          </article>
        ) : (
          <article className="ivm" id="receipt-slip">
            <header className="ivm-top">{logo}<span className="ivm-no">No. {i.number}</span></header>
            <h1 className="ivm-title">INVOICE</h1>
            <p className="ivm-date"><b>Date:</b> {d(i.issued_on)}{i.due_on && <> · <b>Due:</b> {d(i.due_on)}</>}{i.status === "paid" ? <span className="ivm-tag paid">Paid</span> : late ? <span className="ivm-tag late">Overdue</span> : null}</p>
            <div className="ivm-parties">
              <div><b>Billed to:</b>{toLines.map((x) => <span key={x}>{x}</span>)}</div>
              <div><b>From:</b><span>{org?.name}</span>{fromLines.map((x) => <span key={x}>{x}</span>)}</div>
            </div>
            <table className="ivm-items">
              <thead><tr><th>Item</th><th>Quantity</th><th>Price</th><th>Amount</th></tr></thead>
              <tbody>{items.map((x, n) => <tr key={n}><td>{x.description}</td><td>{x.qty}</td><td>{money(x.unit_cents)}</td><td>{money(Math.round(x.qty * x.unit_cents))}</td></tr>)}</tbody>
              <tfoot>
                {Number(i.tax_pct) > 0 && <><tr><td colSpan={2} /><td>Subtotal</td><td>{money(i.subtotal_cents)}</td></tr><tr><td colSpan={2} /><td>Tax ({Number(i.tax_pct)}%)</td><td>{money(i.tax_cents)}</td></tr></>}
                <tr className="ivm-total"><td colSpan={2} /><td><b>Total</b></td><td><b>{money(i.total_cents)}</b></td></tr>
              </tfoot>
            </table>
            <div className="ivm-notes">
              <p><b>Payment method:</b> {payLines.join(" · ") || "Contact us for payment details"}</p>
              <p><b>Note:</b> {i.notes || "Thank you for choosing us!"}</p>
            </div>
            <footer className="ivm-foot">Made with MatXchange · matxchange.co.ke</footer>
          </article>
        )}

        <aside className="iv-side no-print">
          <div className={`ci-st big ${late ? "late" : i.status}`}>{late ? "Overdue" : i.status === "sent" ? "Unpaid" : i.status === "void" ? "Cancelled" : i.status[0].toUpperCase() + i.status.slice(1)}</div>
          <div className="iv-style" role="group" aria-label="Invoice style">
            <ActionForm action={setInvoiceStyle} submit="Minimal" variant={i.style === "minimal" ? undefined : "secondary"}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="style" value="minimal" /></ActionForm>
            <ActionForm action={setInvoiceStyle} submit="Classic" variant={i.style === "classic" ? undefined : "secondary"}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="style" value="classic" /></ActionForm>
          </div>
          <InvoiceShare number={i.number} text={text} email={i.bill_to_email} phone={i.bill_to_phone} />
          {["org_admin", "finance", "fleet_manager", "yard_operator"].includes(me.role) && (
            <div className="iv-acts">
              {i.status === "draft" && <ActionForm action={setInvoiceStatus} submit="Mark as sent"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="status" value="sent" /></ActionForm>}
              {(i.status === "sent" || i.status === "draft") && <ActionForm action={setInvoiceStatus} submit="Mark as paid"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="status" value="paid" /></ActionForm>}
              {i.status !== "void" && i.status !== "paid" && <ActionForm action={setInvoiceStatus} submit="Cancel invoice" variant="danger" confirm="Cancel this invoice?"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="status" value="void" /></ActionForm>}
            </div>
          )}
          {i.client_id && <Link className="btn secondary" href={`/fleet/clients/${i.client_id}`}>Open the business</Link>}
        </aside>
      </div>
    </>
  );
}
