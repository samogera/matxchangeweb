import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import ActionForm from "@/components/ActionForm";
import InvoiceShare from "./InvoiceShare";
import { logoUrl } from "@/lib/logo";
import { setInvoiceStatus } from "../actions";
import { payLink } from "@/lib/pay";
import CopyLink from "./CopyLink";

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
  const text = [`Invoice ${i.number} from ${org?.name}`, `To: ${i.bill_to_name}`, ...items.map((x) => `${x.description}: ${x.qty} x ${money(x.unit_cents)}`), `Total: ${money(i.total_cents)}`, i.due_on ? `Due ${d(i.due_on)}` : "", i.status !== "paid" && i.status !== "void" ? `Pay online by card or mobile money: ${payLink(i.pay_token)}` : ""].filter(Boolean).join("\n");
  const late = i.status === "sent" && i.due_on && i.due_on < new Date().toISOString().slice(0, 10);
  const initials = (org?.name ?? "?").split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();
  const logo = org?.logo_path
    ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="iv-logo" src={logoUrl(org.logo_path)} alt={`${org.name} logo`} />
    : <span className="iv-logo-txt">{initials}</span>;
  const fromLines = [org?.address, org?.county, org?.phone ? `+${org.phone.replace(/^\+/, "")}` : null, org?.email, org?.website, org?.kra_pin ? `KRA PIN ${org.kra_pin}` : null, org?.brs_no ? `Reg. ${org.brs_no}` : null].filter(Boolean) as string[];
  const toLines = [i.bill_to_name, i.bill_to_address, i.bill_to_phone, i.bill_to_email].filter(Boolean) as string[];
  const payLines = [...(i.status !== "paid" && i.status !== "void" ? [`Card or mobile money: ${payLink(i.pay_token)}`] : []), ...pay.map((p) => p.kind === "mpesa" ? `M-Pesa ${p.shortcode ? `Paybill/Till ${p.shortcode}` : p.label}` : `${p.provider ?? p.label}${p.branch ? `, ${p.branch}` : ""}${p.last4 ? `, account ending ${p.last4}` : ""}`), `Reference ${i.number}`];

  return (
    <>
      <div className="crumbs no-print"><Link href="/money/invoices">Client invoices</Link><span>›</span><span>{i.number}</span></div>
      <div className="iv-wrap">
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
              <thead><tr><th>Description</th><th className="ivc-c">Qty</th><th className="ivc-c">Price</th><th>Amount</th></tr></thead>
              <tbody>
                {items.map((x, n) => <tr key={n}><td>{x.description}<small className="ivc-qp">{x.qty} × {money(x.unit_cents)}</small></td><td className="ivc-c">{x.qty}</td><td className="ivc-c">{money(x.unit_cents)}</td><td>{money(Math.round(x.qty * x.unit_cents))}</td></tr>)}
                {Array.from({ length: Math.max(0, 6 - items.length) }, (_, n) => <tr key={`e${n}`} className="ivc-empty"><td /><td className="ivc-c" /><td className="ivc-c" /><td /></tr>)}
              </tbody>
              <tfoot>
                {Number(i.tax_pct) > 0 && <tr className="ivc-sub"><td colSpan={2} className="ivc-gap" /><td>Tax ({Number(i.tax_pct)}%)</td><td>{money(i.tax_cents)}</td></tr>}
                <tr className="ivc-total"><td colSpan={2}><em>Thank you for your business!</em></td><td><b>TOTAL</b></td><td><b>{money(i.total_cents)}</b></td></tr>
              </tfoot>
            </table>
            {i.status === "paid" && <p className="ivc-paid">PAID {d(i.paid_on)}</p>}
            <section className="ivc-pay"><h3>How to pay</h3>{payLines.map((x) => <span key={x}>{x}</span>)}{i.notes && <p>{i.notes}</p>}</section>
            <footer className="ivc-foot">If you have any questions about this invoice, contact {org?.contact_name ?? org?.name}{org?.phone ? `, +${org.phone.replace(/^\+/, "")}` : ""}{org?.email ? `, ${org.email}` : ""}.<small>Made with MatXchange · matxchange.co.ke</small></footer>
          </article>

        <aside className="iv-side no-print">
          <div className={`ci-st big ${late ? "late" : i.status}`}>{late ? "Overdue" : i.status === "sent" ? "Unpaid" : i.status === "void" ? "Cancelled" : i.status[0].toUpperCase() + i.status.slice(1)}</div>
          {i.status !== "paid" && i.status !== "void" && (
            <div className="iv-paylink">
              <b>Online payment link</b>
              <span>Your client pays by card or mobile money. The invoice is marked paid and the money lands in your wallet automatically.</span>
              <CopyLink url={payLink(i.pay_token)} />
            </div>
          )}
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
