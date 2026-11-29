import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, when } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import Donut, { PALETTE } from "@/components/Donut";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Finances" };

async function addEntry(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const amount = Math.round(Number(String(f.get("amount") ?? "").replace(/[^\d.]/g, "")) * 100);
  if (!(amount > 0)) return { error: "Enter the amount." };
  const due = f.get("status") === "due";
  const db = await supabaseServer();
  const { error } = await db.from("money_entries").insert({
    org_id: f.get("org_id"), direction: f.get("direction") === "in" ? "in" : "out", category: String(f.get("category") || "Other"),
    description: String(f.get("description") || f.get("category") || "Entry"), counterparty: f.get("counterparty") || null, amount_cents: amount,
    status: due ? "due" : "paid", due_on: due ? f.get("date") || null : null, paid_on: due ? null : f.get("date") || new Date().toISOString().slice(0, 10),
    reference: f.get("reference") || null, repeats: f.get("repeats") || "none",
  });
  if (error) return { error: error.message };
  revalidatePath("/money");
  return { ok: due ? "Bill added. We'll keep it in your list until it's paid." : "Saved" };
}

async function markPaid(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { data: e, error } = await db.from("money_entries").update({ status: "paid", paid_on: new Date().toISOString().slice(0, 10) }).eq("id", String(f.get("id"))).select("*").single();
  if (error) return { error: error.message };
  // A recurring bill: once paid, the next one is added automatically.
  if (e && e.repeats && e.repeats !== "none") {
    const next = new Date(e.due_on ?? new Date().toISOString().slice(0, 10));
    if (e.repeats === "weekly") next.setDate(next.getDate() + 7);
    else if (e.repeats === "monthly") next.setMonth(next.getMonth() + 1);
    else if (e.repeats === "quarterly") next.setMonth(next.getMonth() + 3);
    else next.setFullYear(next.getFullYear() + 1);
    await db.from("money_entries").insert({ org_id: e.org_id, direction: e.direction, category: e.category, description: e.description, counterparty: e.counterparty,
      amount_cents: e.amount_cents, status: "due", due_on: next.toISOString().slice(0, 10), repeats: e.repeats });
    revalidatePath("/money");
    return { ok: `Marked paid. The next one is due ${next.toLocaleDateString("en-KE", { day: "numeric", month: "short" })}.` };
  }
  revalidatePath("/money");
  return { ok: "Marked paid" };
}

type Entry = { repeats?: string; id: string; direction: "in" | "out"; category: string; description: string; counterparty: string | null; amount_cents: number; status: "paid" | "due"; due_on: string | null; paid_on: string | null; created_at: string };
type Line = { repeats?: string; at: string; dir: "in" | "out"; cat: string; label: string; who: string | null; cents: number; due?: string | null; id?: string; status: "paid" | "due" };
const PERIODS: [string, string, number][] = [["30", "30 days", 30], ["90", "3 months", 90], ["365", "12 months", 365]];
const OUT_CATS = ["Rent", "Wages", "Utilities", "Maintenance", "Licences", "Logistics", "Energy", "Internet & phones", "Equipment", "Taxes", "Other"];
const IN_CATS = ["Sales", "Other income", "Grants", "Services"];

export default async function Money({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const me = await requirePortal("/money");
  const { p = "30" } = await searchParams;
  const period = PERIODS.find((x) => x[0] === p) ?? PERIODS[0];
  const since = new Date(Date.now() - Math.max(period[2], 182) * 864e5).toISOString();
  const db = await supabaseServer();
  const [{ data: entries }, { data: pays }, { data: fuel }, { data: invs }, { data: maint }] = await Promise.all([
    db.from("money_entries").select("*").eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(2000),
    db.from("payouts").select("amount_cents, paid_at, status").eq("org_id", me.org_id!).eq("status", "paid").gte("paid_at", since).limit(20000),
    db.from("fuel_logs").select("cost_cents, filled_at, station").eq("org_id", me.org_id!).gte("filled_at", since).limit(5000),
    db.from("invoices").select("id, invoice_no, org_id, amount_cents, status, created_at, paid_at, due_date, organizations(name), sales_orders(buyer_org_id, customers(name))").gte("created_at", since).limit(5000),
    db.from("vehicle_maintenance").select("cost_cents, done_on, description, status, vendors(name), vehicles(plate)").eq("org_id", me.org_id!).gte("done_on", since.slice(0, 10)).limit(5000),
  ]);

  // Every shilling in and out, from all sources, as one list.
  type Inv = { id: string; invoice_no: string; org_id: string; amount_cents: number; status: string; created_at: string; paid_at: string | null; due_date: string; organizations: { name: string } | null; sales_orders: { buyer_org_id: string | null; customers: { name: string } | null } | null };
  const lines: Line[] = [
    ...((entries ?? []) as Entry[]).map((e): Line => ({ at: e.paid_on ?? e.due_on ?? e.created_at.slice(0, 10), dir: e.direction, cat: e.category, label: e.description, who: e.counterparty, cents: Number(e.amount_cents), due: e.due_on, id: e.id, status: e.status, repeats: e.repeats })),
    ...((pays ?? []) as { amount_cents: number; paid_at: string }[]).map((x): Line => ({ at: x.paid_at, dir: "out", cat: "Collector pay", label: "Collector payout", who: null, cents: Number(x.amount_cents), status: "paid" })),
    ...((fuel ?? []) as { cost_cents: number; filled_at: string; station: string | null }[]).map((x): Line => ({ at: x.filled_at, dir: "out", cat: "Fuel", label: "Fuel", who: x.station, cents: Number(x.cost_cents), status: "paid" })),
    ...((maint ?? []) as unknown as { cost_cents: number; done_on: string; description: string; status: string; vendors: { name: string } | null; vehicles: { plate: string } | null }[])
      .filter((m) => Number(m.cost_cents) > 0)
      .map((m): Line => ({ at: m.done_on, dir: "out", cat: "Maintenance", label: `${m.vehicles?.plate ? m.vehicles.plate + ": " : ""}${m.description}`, who: m.vendors?.name ?? null, cents: Number(m.cost_cents), due: m.status === "scheduled" ? m.done_on : null, status: m.status === "done" ? "paid" : "due" })),
    ...((invs ?? []) as unknown as Inv[]).map((i): Line => i.org_id === me.org_id
      ? { at: i.paid_at ?? i.created_at, dir: "in", cat: "Sales", label: `Invoice ${i.invoice_no}`, who: i.sales_orders?.customers?.name ?? null, cents: Number(i.amount_cents), due: i.due_date, status: i.status === "paid" ? "paid" : "due" }
      : { at: i.paid_at ?? i.created_at, dir: "out", cat: "Material purchases", label: `Invoice ${i.invoice_no}`, who: i.organizations?.name ?? null, cents: Number(i.amount_cents), due: i.due_date, status: i.status === "paid" ? "paid" : "due" }),
  ];
  const from = Date.now() - period[2] * 864e5;
  const inPeriod = lines.filter((l) => l.status === "paid" && Date.parse(l.at) >= from);
  const income = inPeriod.filter((l) => l.dir === "in").reduce((a, l) => a + l.cents, 0);
  const spend = inPeriod.filter((l) => l.dir === "out").reduce((a, l) => a + l.cents, 0);
  const profit = income - spend;
  const bills = lines.filter((l) => l.dir === "out" && l.status === "due").sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));
  const owed = lines.filter((l) => l.dir === "in" && l.status === "due");
  const billsTotal = bills.reduce((a, l) => a + l.cents, 0), owedTotal = owed.reduce((a, l) => a + l.cents, 0);
  const overdue = bills.filter((b) => b.due && Date.parse(b.due) < Date.now() - 864e5);

  const byCat = new Map<string, number>();
  for (const l of inPeriod.filter((x) => x.dir === "out")) byCat.set(l.cat, (byCat.get(l.cat) ?? 0) + l.cents);
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const slices = cats.slice(0, 7).map(([label, value], i) => ({ label, value: value / 100, color: PALETTE[i] }));

  // Last 6 months, income against spending
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d; });
  const mm = months.map((d) => {
    const k = d.toISOString().slice(0, 7);
    const ls = lines.filter((l) => l.status === "paid" && l.at.slice(0, 7) === k);
    return { label: d.toLocaleDateString("en-KE", { month: "short" }), in: ls.filter((l) => l.dir === "in").reduce((a, l) => a + l.cents, 0), out: ls.filter((l) => l.dir === "out").reduce((a, l) => a + l.cents, 0) };
  });
  const peak = Math.max(1, ...mm.flatMap((m) => [m.in, m.out]));
  const canWrite = ["org_admin", "finance", "buyer", "producer"].includes(me.role);
  const recent = [...inPeriod].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 14);

  return (
    <>
      <header className="mo-head">
        <div><h1>Finances</h1><p className="muted">Everything {me.org_name ?? "your organization"} earns and spends, in one place: sales, collector pay, fuel, purchases and bills.</p></div>
        <nav className="seg" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map(([k, l]) => <Link key={k} href={`/money?p=${k}`} aria-current={k === period[0] ? "page" : undefined}>{l}</Link>)}
        </nav>
      </header>

      <div className="mo-kpis">
        <div className={`mo-kpi profit ${profit < 0 ? "neg" : ""}`}><span>Profit, {period[1]}</span><b>{profit < 0 ? "−" : ""}{kes(Math.abs(profit))}</b><em>{income ? `${Math.round((100 * profit) / income)}% margin` : "No income recorded yet"}</em></div>
        <div className="mo-kpi"><span>Money in</span><b>{kes(income)}</b><em>{owedTotal ? `${kes(owedTotal)} still owed to you` : "Nothing owed to you"}</em></div>
        <div className="mo-kpi"><span>Money out</span><b>{kes(spend)}</b><em>{cats[0] ? `Most on ${cats[0][0].toLowerCase()}` : "No spending yet"}</em></div>
        <div className={`mo-kpi ${overdue.length ? "warn" : ""}`}><span>Bills to pay</span><b>{kes(billsTotal)}</b><em>{bills.length ? `${bills.length} open${overdue.length ? `, ${overdue.length} overdue` : ""}` : "All paid"}</em></div>
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head"><h2>In and out, last 6 months</h2><span className="spacer" /><span className="mo-legend"><i className="in" />In <i className="out" />Out</span></div>
          <svg className="mo-bars" viewBox="0 0 600 220" role="img" aria-label="Money in and out per month">
            {[0.25, 0.5, 0.75, 1].map((t) => <line key={t} x1="40" x2="596" y1={190 - 170 * t} y2={190 - 170 * t} className="grid" />)}
            {[0.5, 1].map((t) => <text key={t} x="34" y={194 - 170 * t} textAnchor="end" className="ax">{Math.round((peak * t) / 100000).toLocaleString("en-KE")}k</text>)}
            {mm.map((m, i) => {
              const x = 56 + i * 92, hIn = (170 * m.in) / peak, hOut = (170 * m.out) / peak;
              return (
                <g key={m.label}>
                  <title>{`${m.label}: in ${kes(m.in)}, out ${kes(m.out)}, ${m.in - m.out >= 0 ? "profit" : "loss"} ${kes(Math.abs(m.in - m.out))}`}</title>
                  <rect x={x} y={190 - hIn} width="30" height={Math.max(2, hIn)} rx="5" className="in" />
                  <rect x={x + 34} y={190 - hOut} width="30" height={Math.max(2, hOut)} rx="5" className="out" />
                  <text x={x + 32} y="210" textAnchor="middle" className="ax">{m.label}</text>
                </g>
              );
            })}
          </svg>
        </section>
        <section className="card">
          <div className="card-head"><h2>Where the money goes</h2><span className="spacer" /><span className="muted">{period[1]}</span></div>
          {slices.length ? <Donut slices={slices} total={kes(spend)} caption="spent" format={(n) => `KES ${Math.round(n).toLocaleString("en-KE")}`} /> : <p className="empty">No spending in this period.</p>}
        </section>
      </div>

      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Bills to pay</h2><span className="spacer" /><b>{kes(billsTotal)}</b></div>
          <ul className="mo-list">
            {bills.map((b, i) => {
              const late = b.due && Date.parse(b.due) < Date.now() - 864e5;
              return (
                <li key={b.id ?? `b${i}`}>
                  <div><b>{b.label}</b><span className="cell-sub">{b.repeats && b.repeats !== "none" ? `Repeats ${b.repeats} · ` : ""}{b.who ?? b.cat}{b.due ? ` · due ${new Date(b.due).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}` : ""}</span></div>
                  {late && <span className="pill bad">overdue</span>}
                  <b className="mo-amt">{kes(b.cents)}</b>
                  {b.id && canWrite ? <ActionForm action={markPaid} submit="Mark paid" variant="secondary"><input type="hidden" name="id" value={b.id} /></ActionForm> : <span />}
                </li>
              );
            })}
            {!bills.length && <li className="muted">No open bills.</li>}
          </ul>
        </section>
        <section className="card">
          <div className="card-head"><h2>Recent money in and out</h2></div>
          <ul className="mo-list">
            {recent.map((l, i) => (
              <li key={i}>
                <span className={`mo-dir ${l.dir}`} aria-hidden="true">{l.dir === "in" ? "↓" : "↑"}</span>
                <div><b>{l.label}</b><span className="cell-sub">{l.cat}{l.who ? ` · ${l.who}` : ""} · {when(l.at)}</span></div>
                <b className={`mo-amt ${l.dir}`}>{l.dir === "in" ? "+" : "−"}{kes(l.cents)}</b>
              </li>
            ))}
            {!recent.length && <li className="muted">Nothing in this period.</li>}
          </ul>
        </section>
      </div>

      {canWrite && (
        <section className="card" id="add">
          <h2 style={{ marginTop: 0 }}>Add a bill, expense or income</h2>
          <p className="cell-sub" style={{ marginTop: 0 }}>Recurring bills such as rent, wages or internet come back on their own: mark one paid and the next is added.</p>
          <ActionForm action={addEntry} submit="Save" className="grid-form">
            <input type="hidden" name="org_id" value={me.org_id!} />
            <label>Type
              <select name="direction" defaultValue="out"><option value="out">Money out (bill or expense)</option><option value="in">Money in (income)</option></select>
            </label>
            <label>Category
              <select name="category" defaultValue="Rent">
                <optgroup label="Money out">{OUT_CATS.map((c) => <option key={c}>{c}</option>)}</optgroup>
                <optgroup label="Money in">{IN_CATS.map((c) => <option key={c}>{c}</option>)}</optgroup>
              </select>
            </label>
            <label>What for<input name="description" placeholder="e.g. Yard rent, December" required /></label>
            <label>Paid to or from<input name="counterparty" placeholder="e.g. Kenya Power" /></label>
            <label>Amount (KES)<input name="amount" inputMode="decimal" placeholder="18,600" required /></label>
            <label>Status
              <select name="status" defaultValue="paid"><option value="paid">Already paid</option><option value="due">Still to pay (a bill)</option></select>
            </label>
            <label>Date (paid on, or due on)<input name="date" type="date" /></label>
            <label>Reference<input name="reference" placeholder="M-Pesa code or invoice number" /></label>
            <label>Repeats
              <select name="repeats" defaultValue="none">
                <option value="none">Just once</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
                <option value="quarterly">Every 3 months</option><option value="yearly">Every year</option>
              </select>
            </label>
          </ActionForm>
          <p className="cell-sub" style={{ marginBottom: 0 }}>Collector payouts, fuel, sales invoices and material purchases are added automatically.</p>
        </section>
      )}
    </>
  );
}
