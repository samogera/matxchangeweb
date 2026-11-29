import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import ActionForm from "@/components/ActionForm";
import InvoiceShare from "./InvoiceShare";
import { setInvoiceStatus } from "../actions";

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
    db.from("organizations").select("name, phone, email, kra_pin, county").eq("id", i.org_id).single(),
    db.from("payment_methods").select("kind, label, provider, holder_name, last4, shortcode, branch, is_default").eq("org_id", i.org_id).eq("active", true).order("is_default", { ascending: false }),
  ]);
  const items = (i.items ?? []) as Item[];
  type PM = { kind: string; label: string; provider: string | null; holder_name: string | null; last4: string | null; shortcode: string | null; branch: string | null };
  const pay = ((pms ?? []) as PM[]).filter((p) => p.kind === "mpesa" || p.kind === "bank").slice(0, 2);
  const text = [`Invoice ${i.number} from ${org?.name}`, `To: ${i.bill_to_name}`, ...items.map((x) => `${x.description}: ${x.qty} x ${money(x.unit_cents)}`), `Total: ${money(i.total_cents)}`, i.due_on ? `Due ${d(i.due_on)}` : ""].filter(Boolean).join("\n");
  const late = i.status === "sent" && i.due_on && i.due_on < new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="crumbs no-print"><Link href="/money/invoices">Client invoices</Link><span>›</span><span>{i.number}</span></div>
      <div className="iv-wrap">
        <article className="iv" id="receipt-slip">
          <header className="iv-top">
            <div className="iv-from">
              <span className="iv-mark" aria-hidden="true">{(org?.name ?? "?").split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()}</span>
              <b>{org?.name}</b>
              <span>{[org?.phone ? `+${org.phone.replace(/^\+/, "")}` : null, org?.email, org?.county].filter(Boolean).join(" · ")}</span>
              {org?.kra_pin && <span>KRA PIN {org.kra_pin}</span>}
            </div>
            <div className="iv-title"><h1>Invoice</h1><span>{i.number}</span>{i.status === "paid" ? <em className="iv-tag paid">Paid</em> : late ? <em className="iv-tag late">Overdue</em> : null}</div>
          </header>
          <div className="iv-meta">
            <div><span>Billed to</span><b>{i.bill_to_name}</b>{[i.bill_to_address, i.bill_to_phone, i.bill_to_email].filter(Boolean).map((x: string) => <small key={x}>{x}</small>)}</div>
            <div><span>Invoice date</span><b>{d(i.issued_on)}</b></div>
            <div><span>Due</span><b>{d(i.due_on)}</b></div>
          </div>
          <table className="iv-items">
            <thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
            <tbody>{items.map((x, n) => <tr key={n}><td>{x.description}</td><td>{x.qty}</td><td>{money(x.unit_cents)}</td><td>{money(Math.round(x.qty * x.unit_cents))}</td></tr>)}</tbody>
          </table>
          <div className="iv-sum">
            <div className="iv-due"><span>Amount due</span><b>{i.status === "paid" ? money(0) : money(i.total_cents)}</b>{i.due_on && i.status !== "paid" && <small>by {d(i.due_on)}</small>}</div>
            <div><span>Subtotal</span><b>{money(i.subtotal_cents)}</b></div>
            {Number(i.tax_pct) > 0 && <div><span>Tax ({Number(i.tax_pct)}%)</span><b>{money(i.tax_cents)}</b></div>}
            <div className="grand"><span>Total due</span><b>{money(i.total_cents)}</b></div>
            {i.status === "paid" && <div className="iv-paid">Paid {d(i.paid_on)}</div>}
          </div>
          <footer className="iv-foot">
            <div>
              <h3>How to pay</h3>
              {pay.length ? pay.map((p, n) => (
                <p key={n}>{p.kind === "mpesa" ? `M-Pesa ${p.shortcode ? `Paybill/Till ${p.shortcode}` : p.label}` : `${p.provider ?? p.label}${p.branch ? `, ${p.branch}` : ""}${p.last4 ? `, account ending ${p.last4}` : ""}`}{p.holder_name ? ` · ${p.holder_name}` : ""}</p>
              )) : <p>Contact us for payment details.</p>}
              <p>Reference: {i.number}</p>
            </div>
            <div>
              <h3>Notes</h3>
              <p>{i.notes || "Thank you for recycling with us."}</p>
            </div>
          </footer>
          <p className="iv-made">Made with MatXchange · matxchange.co.ke</p>
        </article>

        <aside className="iv-side no-print">
          <div className={`ci-st big ${late ? "late" : i.status}`}>{late ? "Overdue" : i.status === "sent" ? "Unpaid" : i.status === "void" ? "Cancelled" : i.status[0].toUpperCase() + i.status.slice(1)}</div>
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
