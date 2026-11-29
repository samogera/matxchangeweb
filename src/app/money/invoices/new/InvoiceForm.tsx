"use client";
import { useActionState, useState } from "react";
import { createInvoice } from "../actions";

type Client = { id: string; name: string; email: string | null; contact_phone: string | null; address: string | null; ward: string | null; fee_cents: number | null; fee_period: string };
type Row = { key: number; description: string; qty: string; price: string };
const money = (c: number) => `KES ${(c / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const PERIOD: Record<string, string> = { monthly: "monthly collection", weekly: "weekly collection", per_pickup: "per pickup" };

/** A simple invoice: who it's for, what for, how much. Totals work themselves out as you type. */
export default function InvoiceForm({ orgId, clients, pick }: { orgId: string; clients: Client[]; pick?: string }) {
  const first = clients.find((c) => c.id === pick);
  const month = new Date().toLocaleDateString("en-KE", { month: "long", year: "numeric" });
  const [clientId, setClientId] = useState(first?.id ?? "");
  const [to, setTo] = useState({ name: first?.name ?? "", email: first?.email ?? "", phone: first?.contact_phone ? `+${first.contact_phone}` : "", address: [first?.address, first?.ward].filter(Boolean).join(", ") });
  const [rows, setRows] = useState<Row[]>([{ key: 1, description: first?.fee_cents ? `Waste collection, ${month}` : "", qty: "1", price: first?.fee_cents ? String(first.fee_cents / 100) : "" }]);
  const [tax, setTax] = useState("0");
  const due = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const [state, action, pending] = useActionState(createInvoice, null);

  const choose = (id: string) => {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (!c) return;
    setTo({ name: c.name, email: c.email ?? "", phone: c.contact_phone ? `+${c.contact_phone}` : "", address: [c.address, c.ward].filter(Boolean).join(", ") });
    if (c.fee_cents) setRows([{ key: Date.now(), description: `Waste collection, ${month} (${PERIOD[c.fee_period] ?? ""})`, qty: "1", price: String(c.fee_cents / 100) }]);
  };
  const cents = (r: Row) => Math.round((Number(r.qty) || 0) * (Number(r.price.replace(/,/g, "")) || 0) * 100);
  const sub = rows.reduce((a, r) => a + cents(r), 0);
  const taxC = Math.round((sub * (Number(tax) || 0)) / 100);
  const items = rows.map((r) => ({ description: r.description, qty: Number(r.qty) || 0, unit_cents: Math.round((Number(r.price.replace(/,/g, "")) || 0) * 100) }));
  const set = (k: number, p: Partial<Row>) => setRows(rows.map((r) => (r.key === k ? { ...r, ...p } : r)));

  return (
    <form action={action} className="ivf">
      <input type="hidden" name="org_id" value={orgId} />
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <section className="card">
        <h2>Bill to</h2>
        {clients.length > 0 && (
          <label>One of your businesses<select value={clientId} onChange={(e) => choose(e.target.value)}><option value="">Someone else</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        )}
        <div className="grid-form">
          <label>Name<input name="bill_to_name" value={to.name} onChange={(e) => setTo({ ...to, name: e.target.value })} required /></label>
          <label>Email <span className="opt">optional</span><input name="bill_to_email" type="email" value={to.email} onChange={(e) => setTo({ ...to, email: e.target.value })} /></label>
          <label>Phone <span className="opt">optional</span><input name="bill_to_phone" value={to.phone} onChange={(e) => setTo({ ...to, phone: e.target.value })} /></label>
          <label>Address <span className="opt">optional</span><input name="bill_to_address" value={to.address} onChange={(e) => setTo({ ...to, address: e.target.value })} /></label>
        </div>
      </section>

      <section className="card">
        <h2>What for</h2>
        <div className="ivf-rows">
          <div className="ivf-row head"><span>Description</span><span>Qty</span><span>Price (KES)</span><span>Amount</span><span /></div>
          {rows.map((r) => (
            <div key={r.key} className="ivf-row">
              <input value={r.description} onChange={(e) => set(r.key, { description: e.target.value })} placeholder="e.g. Waste collection, December" aria-label="Description" />
              <input value={r.qty} onChange={(e) => set(r.key, { qty: e.target.value })} inputMode="decimal" aria-label="Quantity" />
              <input value={r.price} onChange={(e) => set(r.key, { price: e.target.value })} inputMode="decimal" placeholder="0" aria-label="Price" />
              <b>{money(cents(r))}</b>
              <button type="button" className="ivf-x" aria-label="Remove line" onClick={() => setRows(rows.length > 1 ? rows.filter((x) => x.key !== r.key) : rows)} disabled={rows.length === 1}>×</button>
            </div>
          ))}
        </div>
        <button type="button" className="secondary sm" onClick={() => setRows([...rows, { key: Date.now(), description: "", qty: "1", price: "" }])}>Add a line</button>
        <div className="ivf-tot">
          <div><span>Subtotal</span><b>{money(sub)}</b></div>
          <div><span>Tax <input name="tax_pct" value={tax} onChange={(e) => setTax(e.target.value)} inputMode="decimal" aria-label="Tax percent" />%</span><b>{money(taxC)}</b></div>
          <div className="grand"><span>Total</span><b>{money(sub + taxC)}</b></div>
        </div>
      </section>

      <section className="card">
        <h2>Style</h2>
        <div className="ivf-styles">
          <label className="ivf-style"><input type="radio" name="style" value="minimal" defaultChecked /><span className="ivf-thumb min"><i /><b>INVOICE</b><em /><em /><em /></span><span>Minimal</span></label>
          <label className="ivf-style"><input type="radio" name="style" value="classic" /><span className="ivf-thumb cls"><i /><b>INVOICE</b><em /><em /><em /></span><span>Classic</span></label>
        </div>
      </section>

      <section className="card">
        <h2>Dates and notes</h2>
        <div className="grid-form">
          <label>Invoice date<input type="date" name="issued_on" defaultValue={new Date().toISOString().slice(0, 10)} /></label>
          <label>Due date<input type="date" name="due_on" defaultValue={due} /></label>
          <label className="wide">Note to the client <span className="opt">optional</span><input name="notes" placeholder="Thank you for recycling with us." /></label>
        </div>
      </section>
      {state?.error && <div className="msg err" role="alert">{state.error}</div>}
      <div className="ivf-actions">
        <button name="status" value="draft" className="secondary" disabled={pending}>Save as draft</button>
        <button name="status" value="sent" disabled={pending}>{pending ? "Creating…" : `Create invoice for ${money(sub + taxC)}`}</button>
      </div>
    </form>
  );
}
