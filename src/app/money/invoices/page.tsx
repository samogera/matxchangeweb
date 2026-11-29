import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes } from "@/lib/format";

export const metadata = { title: "Client invoices" };

type I = { id: string; number: string; bill_to_name: string; issued_on: string; due_on: string | null; status: string; total_cents: number };

export default async function ClientInvoices({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const me = await requirePortal("/money");
  const { s } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("client_invoices").select("id, number, bill_to_name, issued_on, due_on, status, total_cents").eq("org_id", me.org_id!).order("issued_on", { ascending: false }).order("number", { ascending: false }).limit(300);
  const all = (data ?? []) as I[];
  const today = new Date().toISOString().slice(0, 10);
  const late = (i: I) => i.status === "sent" && i.due_on != null && i.due_on < today;
  const list = all.filter((i) => !s || (s === "late" ? late(i) : i.status === s));
  const sum = (xs: I[]) => xs.reduce((a, i) => a + Number(i.total_cents), 0);
  const d = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—");
  return (
    <>
      <header className="page-head">
        <div className="titles"><h1>Client invoices</h1><p>Invoices you send to businesses and households for collection and other services. Paid invoices go straight into Finances.</p></div>
        <Link className="btn" href="/money/invoices/new">New invoice</Link>
      </header>
      <div className="mo-kpis">
        <div className="mo-kpi"><span>Waiting to be paid</span><b>{kes(sum(all.filter((i) => i.status === "sent")))}</b><em>{all.filter((i) => i.status === "sent").length} invoices</em></div>
        <div className="mo-kpi"><span>Overdue</span><b>{kes(sum(all.filter(late)))}</b><em>{all.filter(late).length} past the due date</em></div>
        <div className="mo-kpi"><span>Paid this month</span><b>{kes(sum(all.filter((i) => i.status === "paid" && i.issued_on.slice(0, 7) === today.slice(0, 7))))}</b><em>by invoice date</em></div>
        <div className="mo-kpi"><span>Drafts</span><b>{all.filter((i) => i.status === "draft").length}</b><em>not sent yet</em></div>
      </div>
      <nav className="seg" aria-label="Filter">
        {[["", "All"], ["sent", "Unpaid"], ["late", "Overdue"], ["paid", "Paid"], ["draft", "Drafts"], ["void", "Cancelled"]].map(([k, l]) => (
          <Link key={k} href={k ? `/money/invoices?s=${k}` : "/money/invoices"} aria-current={(s ?? "") === k ? "page" : undefined}>{l}</Link>
        ))}
      </nav>
      <div className="card ci-list">
        {list.map((i) => (
          <Link key={i.id} href={`/money/invoices/${i.id}`} className="ci-row">
            <b>{i.number}</b>
            <span className="ci-who">{i.bill_to_name}<small>{d(i.issued_on)}{i.due_on ? ` · due ${d(i.due_on)}` : ""}</small></span>
            <span className={`ci-st ${late(i) ? "late" : i.status}`}>{late(i) ? "Overdue" : i.status === "sent" ? "Unpaid" : i.status === "void" ? "Cancelled" : i.status[0].toUpperCase() + i.status.slice(1)}</span>
            <b className="ci-amt">{kes(i.total_cents)}</b>
          </Link>
        ))}
        {!list.length && <div className="empty">No invoices here. <Link href="/money/invoices/new">Create your first one</Link>.</div>}
      </div>
    </>
  );
}
