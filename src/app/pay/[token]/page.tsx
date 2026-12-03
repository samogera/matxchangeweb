import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ActionForm from "@/components/ActionForm";
import { paystack } from "@/lib/pay";
import { logoUrl } from "@/lib/logo";
import { payByLink } from "../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pay an invoice", robots: { index: false, follow: false } };

type Inv = {
  kind: "client_invoice" | "plan"; number: string; from: string; from_email: string | null; from_phone: string | null; logo_path: string | null;
  to: string | null; email: string | null; items: { description: string; qty: number; unit_cents: number }[];
  tax_cents: number; tax_pct: number; total_cents: number; issued_on: string | null; due_on: string | null; paid: boolean; cancelled?: boolean; notes: string | null;
};
const money = (c: number) => `KES ${(Number(c) / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" }) : null);

export default async function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await paystack<Inv>({ action: "lookup", token });
  if (inv.error || !inv.number) return notFound();
  const initials = inv.from.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const late = !inv.paid && inv.due_on && inv.due_on < new Date().toISOString().slice(0, 10);

  return (
    <main className="pay">
      <div className="pay-card">
        <header className="pay-from">
          {inv.logo_path
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={logoUrl(inv.logo_path)} alt="" />
            : inv.kind === "plan" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src="/logo-sm.png" alt="" /> : <span>{initials}</span>}
          <div><b>{inv.from}</b><small>Invoice {inv.number}{inv.to ? ` · for ${inv.to}` : ""}</small></div>
        </header>

        <div className="pay-amount">
          <small>{inv.paid ? "Paid" : late ? "Overdue" : "Amount due"}</small>
          <b>{money(inv.total_cents)}</b>
          {!inv.paid && inv.due_on && <span>Due {date(inv.due_on)}</span>}
        </div>

        <ul className="pay-items">
          {inv.items.map((x, i) => <li key={i}><span>{x.description}{Number(x.qty) !== 1 ? ` × ${x.qty}` : ""}</span><b>{money(Math.round(Number(x.qty) * Number(x.unit_cents)))}</b></li>)}
          {Number(inv.tax_pct) > 0 && <li className="muted"><span>Tax ({Number(inv.tax_pct)}%)</span><b>{money(inv.tax_cents)}</b></li>}
        </ul>

        {inv.paid ? (
          <p className="pay-done">This invoice is paid. Thank you.</p>
        ) : inv.cancelled ? (
          <p className="pay-done off">This invoice was cancelled.</p>
        ) : (
          <ActionForm action={payByLink} submit={`Pay ${money(inv.total_cents)}`} className="pay-form">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="kind" value={inv.kind} />
            <label>Email for your receipt<input name="email" type="email" required defaultValue={inv.email ?? ""} autoComplete="email" /></label>
          </ActionForm>
        )}
        <p className="pay-note">Pay by card (Visa, Mastercard and others) or mobile money. Checkout is handled securely by Paystack; MatXchange never sees your card details.</p>
        {inv.notes && <p className="pay-note">{inv.notes}</p>}
        <footer className="pay-foot">
          Questions? Contact {inv.from}{inv.from_phone ? `, +${inv.from_phone.replace(/^\+/, "")}` : ""}{inv.from_email ? `, ${inv.from_email}` : ""}.
          <span><a href="/">MatXchange</a> · <a href="/refunds">Refunds</a> · <a href="/terms">Terms</a></span>
        </footer>
      </div>
    </main>
  );
}
