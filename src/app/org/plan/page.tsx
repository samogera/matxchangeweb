import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Plan & billing" };

const PLANS: [string, string, string][] = [
  ["starter", "Starter", "One yard or site getting started with digital weigh-ins and payouts."],
  ["growth", "Growth", "Several sites, a fleet and a bigger team."],
  ["enterprise", "Enterprise", "Large networks, producers and custom needs."],
];
const label = (p: string) => p[0].toUpperCase() + p.slice(1);
const STATUS: Record<string, string> = { requested: "Waiting for our invoice", invoiced: "Invoice ready", paid: "Paid", cancelled: "Cancelled" };

async function request(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const { error } = await db.from("plan_requests").insert({ org_id: me.org_id, plan: f.get("plan"), billing: f.get("billing"), notes: String(f.get("notes") ?? "").trim() || null });
  if (error) return { error: "Couldn't send the request. Try again." };
  revalidatePath("/org/plan");
  return { ok: "Request sent. We'll send your invoice here and by email, usually within one working day." };
}
async function cancel(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("plan_requests").update({ status: "cancelled" }).eq("id", String(f.get("id"))).eq("status", "requested");
  if (error) return { error: error.message };
  revalidatePath("/org/plan");
  return { ok: "Request cancelled" };
}

export default async function Plan() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const [{ data: org }, { data: reqs }] = await Promise.all([
    db.from("organizations").select("plan").eq("id", me.org_id!).maybeSingle(),
    db.from("plan_requests").select("id, plan, billing, status, invoice_no, amount_cents, due_on, pay_token, created_at, paid_at").eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(20),
  ]);
  const open = (reqs ?? []).find((r) => r.status === "requested" || r.status === "invoiced");

  return (
    <div className="pl">
      <h1>Plan & billing</h1>
      <section className="card pl-now">
        <small>Current plan</small>
        <b>{label(org?.plan ?? "pilot")}</b>
        <span className="muted">Pay by card or mobile money once your invoice is ready.</span>
      </section>

      {open ? (
        <section className="card pl-open">
          <h2>{open.status === "invoiced" ? "Your invoice is ready" : "Request received"}</h2>
          <p className="muted">{label(open.plan)} plan, {open.billing}. {STATUS[open.status]}.</p>
          {open.status === "invoiced" && open.amount_cents && (
            <div className="pl-pay">
              <div><small>Invoice {open.invoice_no}</small><b>{kes(open.amount_cents)}</b>{open.due_on && <span className="muted">Due {new Date(open.due_on).toLocaleDateString("en-KE", { day: "numeric", month: "long" })}</span>}</div>
              <a className="btn" href={`/pay/${open.pay_token}`}>Pay now</a>
            </div>
          )}
          {open.status === "requested" && (
            <ActionForm action={cancel} submit="Cancel request" variant="secondary" confirm="Cancel this request?"><input type="hidden" name="id" value={open.id} /></ActionForm>
          )}
        </section>
      ) : (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Request a plan</h2>
          <p className="muted" style={{ marginTop: 0 }}>Choose what fits. We&apos;ll confirm the price and send an invoice you can pay online.</p>
          <ActionForm action={request} submit="Send request" className="pl-form">
            <fieldset className="pl-choices">
              <legend className="sr-only">Plan</legend>
              {PLANS.map(([v, n, d], i) => (
                <label key={v} className="pl-choice"><input type="radio" name="plan" value={v} defaultChecked={i === 0} required /><span><b>{n}</b><small>{d}</small></span></label>
              ))}
            </fieldset>
            <label>Billing
              <select name="billing" defaultValue="monthly"><option value="monthly">Monthly</option><option value="quarterly">Every 3 months</option><option value="yearly">Yearly</option></select>
            </label>
            <label>Anything we should know? <span className="opt">optional</span><textarea name="notes" rows={3} placeholder="Number of sites, vehicles or people" /></label>
          </ActionForm>
        </section>
      )}

      {(reqs ?? []).some((r) => r.status === "paid" || r.status === "cancelled") && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>History</h2>
          <ul className="cp-list">
            {(reqs ?? []).filter((r) => r.status === "paid" || r.status === "cancelled").map((r) => (
              <li key={r.id}><b>{label(r.plan)} plan, {r.billing}{r.amount_cents ? ` · ${kes(r.amount_cents)}` : ""}</b>
                <span>{STATUS[r.status]}{r.paid_at ? ` on ${new Date(r.paid_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}` : ""}{r.invoice_no ? ` · ${r.invoice_no}` : ""}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
