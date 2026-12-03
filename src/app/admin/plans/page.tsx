import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, toCents, when } from "@/lib/format";
import { payLink } from "@/lib/pay";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Plan requests" };

async function sendInvoice(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const cents = toCents(String(f.get("amount") ?? "").replace(/[,\s]/g, ""));
  if (cents < 100) return { error: "Enter the amount in KES." };
  const { data: no, error } = await db.rpc("invoice_plan_request", { p_id: f.get("id"), p_amount_cents: cents, p_due_on: f.get("due") || null });
  if (error) return { error: error.message };
  // The database tells the organization's admins in the app (see invoice_plan_request).
  revalidatePath("/admin/plans");
  return { ok: `Invoice ${no} sent` };
}

export default async function PlanRequests() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const { data: reqs } = await db.from("plan_requests").select("id, plan, billing, notes, status, invoice_no, amount_cents, due_on, pay_token, created_at, paid_at, organizations(name, kind, county)").order("created_at", { ascending: false }).limit(100);
  const open = (reqs ?? []).filter((r) => r.status === "requested" || r.status === "invoiced");
  const done = (reqs ?? []).filter((r) => r.status === "paid" || r.status === "cancelled");
  type O = { name: string; kind: string; county: string | null };

  return (
    <>
      <h1>Plan requests</h1>
      <p className="muted" style={{ marginTop: "-.75rem" }}>Organizations ask for a plan here. Set the price to send an invoice they pay online; the plan switches on by itself once paid.</p>
      {!open.length && <div className="card empty">No open requests.</div>}
      <div className="pr-list">
        {open.map((r) => {
          const o = r.organizations as unknown as O;
          return (
            <section key={r.id} className="card pr">
              <div className="pr-top"><b>{o?.name}</b><span className={`pill ${r.status === "invoiced" ? "warn" : ""}`}>{r.status === "invoiced" ? `Invoiced ${r.invoice_no}` : "New"}</span></div>
              <p className="muted">{r.plan[0].toUpperCase() + r.plan.slice(1)} plan, {r.billing} · asked {when(r.created_at)}{o?.county ? ` · ${o.county}` : ""}</p>
              {r.notes && <p className="pr-notes">{r.notes}</p>}
              {r.status === "invoiced" && r.amount_cents && <p>{kes(r.amount_cents)} · pay link <a href={payLink(r.pay_token)} target="_blank" rel="noreferrer">{payLink(r.pay_token).replace("https://", "")}</a></p>}
              <ActionForm action={sendInvoice} submit={r.status === "invoiced" ? "Update invoice" : "Send invoice"} className="pr-form">
                <input type="hidden" name="id" value={r.id} />
                <label>Amount (KES)<input name="amount" inputMode="decimal" required defaultValue={r.amount_cents ? String(r.amount_cents / 100) : ""} /></label>
                <label>Due<input name="due" type="date" defaultValue={r.due_on ?? ""} /></label>
              </ActionForm>
            </section>
          );
        })}
      </div>
      {done.length > 0 && (
        <section className="card" style={{ marginTop: "1.5rem" }}>
          <h2 style={{ marginTop: 0 }}>Closed</h2>
          <ul className="cp-list">
            {done.map((r) => <li key={r.id}><b>{(r.organizations as unknown as O)?.name} · {r.plan}</b><span>{r.status === "paid" ? `Paid ${r.amount_cents ? kes(r.amount_cents) : ""} ${when(r.paid_at)}` : "Cancelled"}{r.invoice_no ? ` · ${r.invoice_no}` : ""}</span></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
