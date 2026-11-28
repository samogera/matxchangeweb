import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, toCents, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Kpi from "@/components/Kpi";
import PayCard, { type Method } from "@/components/PayCard";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Wallet" };

type Entry = { id: number; kind: string; amount_cents: number; description: string; reference: string | null; at: string; method_id: string | null };

async function addMethod(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const kind = String(f.get("kind"));
  const digits = String(f.get("number") ?? "").replace(/\D/g, "");
  if (kind !== "mpesa" && digits.length < 4) return { error: "Enter at least the last 4 digits." };
  const db = await supabaseServer();
  const { error } = await db.from("payment_methods").insert({
    org_id: f.get("org_id"), kind, label: String(f.get("label") || (kind === "mpesa" ? "M-Pesa float" : kind === "bank" ? "Bank account" : "Card")),
    provider: f.get("provider") || (kind === "mpesa" ? "Safaricom" : null), holder_name: f.get("holder_name") || null,
    last4: kind === "mpesa" ? null : digits.slice(-4), shortcode: kind === "mpesa" ? digits || null : null,
    branch: f.get("branch") || null, expiry: f.get("expiry") || null,
  });
  if (error) return { error: error.message.includes("expiry") ? "Expiry must look like 08/28." : error.message };
  revalidatePath("/finance");
  return { ok: "Payment method added. Only the last 4 digits were saved." };
}
async function makeDefault(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("set_default_method", { p_method: f.get("id") }, "Default updated", "/finance");
}
async function topUp(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("record_topup", { p_method: f.get("method"), p_amount_cents: toCents(f.get("amount")), p_reference: f.get("ref"), p_note: f.get("note") || null },
    "Top-up recorded", "/finance");
}

export default async function Wallet({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const me = await requirePortal("/finance");
  const { k = "all" } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("wallet_entries").select("id, kind, amount_cents, description, reference, at, method_id").eq("org_id", me.org_id!).order("at", { ascending: false }).limit(100);
  if (k !== "all") q = q.eq("kind", k);
  const [{ data: w }, { data: methods }, { data: entries }, { data: pending }] = await Promise.all([
    db.from("v_wallet").select("*").eq("org_id", me.org_id!).maybeSingle(),
    db.from("payment_methods").select("*").eq("org_id", me.org_id!).eq("active", true).order("is_default", { ascending: false }).order("created_at"),
    q,
    db.from("payouts").select("amount_cents").eq("org_id", me.org_id!).eq("status", "pending_approval"),
  ]);
  const ms = (methods ?? []) as Method[];
  const byId = new Map<string, Method>(ms.map((m) => [m.id, m] as const));
  const bal = Number(w?.balance_cents ?? 0);
  const whole = Math.trunc(bal / 100).toLocaleString("en-KE");
  const cents = String(Math.abs(bal % 100)).padStart(2, "0");
  const approvals = (pending ?? []).length;

  return (
    <>
      <Greeting name={me.full_name} description="Your payout float, payment methods and every shilling in and out." >
        <Link className="btn secondary" href="/finance/payouts">Payouts{approvals ? ` · ${approvals} to approve` : ""}</Link>
        <a className="btn" href="#topup">Record top-up</a>
      </Greeting>

      <div className="split">
        <div className="balance">
          <div className="bh">
            <div><b>Payout float</b><small>Available to pay collectors</small></div>
            <span className="pill" style={{ background: "rgba(255,255,255,.12)", color: "#fff" }}>KES</span>
          </div>
          <div className="inner">
            <div className="amount">
              <div className="l">Available funds</div>
              <div className="v">{bal < 0 ? "−" : ""}KES {whole.replace("-", "")}<span className="c">.{cents}</span></div>
            </div>
            <div className="acts">
              <a href="#topup">Top up</a>
              <Link href="/finance/payouts">Pay out</Link>
            </div>
          </div>
          <div className="sub">
            <div>In, 30 days<b>{kes(w?.in_30d_cents ?? 0)}</b></div>
            <div>Out, 30 days<b>{kes(w?.out_30d_cents ?? 0)}</b></div>
            <div>Committed<b>{kes(w?.committed_cents ?? 0)}</b></div>
            <div>M-Pesa reports<b>{w?.provider_balance_cents != null ? kes(w.provider_balance_cents) : "Not connected"}</b></div>
          </div>
        </div>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Health</h2>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
            <Kpi label="Waiting approval" value={approvals} hint={kes((pending ?? []).reduce((a: number, p: { amount_cents: number }) => a + Number(p.amount_cents), 0))} />
            <Kpi label="Runway" value={Number(w?.out_30d_cents) > 0 ? `${Math.max(0, Math.floor(bal / (Number(w?.out_30d_cents) / 30)))} days` : "—"} hint="at the last 30 days' pace" />
          </div>
          {bal < Number(w?.committed_cents ?? 0) && (
            <div className="banner" style={{ marginTop: "1rem", marginBottom: 0 }}>
              Float is below what is already committed to collectors. Top up before approving more payouts.
            </div>
          )}
        </section>
      </div>

      <div className="card-head" style={{ marginTop: "1.5rem" }}><h2>Payment methods</h2></div>
      <div className="paycards">
        {ms.map((m) => (
          <div key={m.id}>
            <PayCard m={m} selected={m.is_default} />
            {!m.is_default && (
              <ActionForm action={makeDefault} submit="Make default" variant="secondary" className="inline">
                <input type="hidden" name="id" value={m.id} />
              </ActionForm>
            )}
          </div>
        ))}
        <a className="add-method" href="#add-method"><span><b style={{ fontSize: "1.6rem" }}>+</b><br />Add M-Pesa, bank or card</span></a>
      </div>

      <section className="card" style={{ marginTop: "1.5rem" }}>
        <div className="card-head">
          <h2>Transaction history</h2><span className="spacer" />
          <nav className="seg" style={{ margin: 0 }} aria-label="Filter">
            {[["all", "All"], ["topup", "Top-ups"], ["payout", "Payouts"], ["fee", "Fees"], ["adjustment", "Adjustments"]].map(([key, label]) => (
              <Link key={key} href={`/finance?k=${key}`} aria-current={key === k ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>When</th><th>Description</th><th>Type</th><th>Method</th><th>Reference</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {((entries ?? []) as Entry[]).map((e) => {
                const m = e.method_id ? byId.get(e.method_id) : undefined;
                return (
                  <tr key={e.id}>
                    <td className="cell-sub">{when(e.at)}</td>
                    <td className="cell-main">{e.description}</td>
                    <td><span className={`pill ${e.amount_cents > 0 ? "good" : "copper"}`}>{e.kind.replace("_", " ")}</span></td>
                    <td>{m ? <span className="method-tag"><i className={m.kind} />{m.kind === "mpesa" ? "M-Pesa" : `•••• ${m.last4}`}</span> : "—"}</td>
                    <td className="mono">{e.reference ?? "—"}</td>
                    <td className="num" style={{ color: e.amount_cents > 0 ? "var(--good)" : "var(--ink)", fontWeight: 600 }}>
                      {e.amount_cents > 0 ? "+" : "−"}{kes(Math.abs(e.amount_cents))}
                    </td>
                  </tr>
                );
              })}
              {!entries?.length && <tr><td colSpan={6} className="empty">No transactions yet. Record your first float top-up below.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="split even">
        <section className="card" id="topup">
          <h2 style={{ marginTop: 0 }}>Record a float top-up</h2>
          <ActionForm action={topUp} submit="Record top-up" className="grid-form">
            <label>Into
              <select name="method" required>{ms.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
            </label>
            <label>Amount (KES)<input name="amount" inputMode="decimal" required /></label>
            <label>Transaction reference<input name="ref" required placeholder="M-Pesa or bank ref" /></label>
            <label>Note<input name="note" /></label>
          </ActionForm>
          {!ms.length && <p className="muted">Add a payment method first.</p>}
        </section>
        <section className="card" id="add-method">
          <h2 style={{ marginTop: 0 }}>Add a payment method</h2>
          <ActionForm action={addMethod} submit="Add method" className="grid-form">
            <input type="hidden" name="org_id" value={me.org_id!} />
            <label>Type
              <select name="kind" defaultValue="mpesa"><option value="mpesa">M-Pesa (B2C float)</option><option value="bank">Bank account</option><option value="card">Card</option></select>
            </label>
            <label>Name it<input name="label" placeholder="e.g. Equity payroll account" /></label>
            <label>Bank or card brand<input name="provider" placeholder="Equity, KCB, Visa…" /></label>
            <label>Account or card holder<input name="holder_name" /></label>
            <label>Shortcode, or last 4 digits<input name="number" inputMode="numeric" placeholder="600000 or 4349" /></label>
            <label>Branch (bank)<input name="branch" /></label>
            <label>Expiry (card)<input name="expiry" placeholder="08/28" /></label>
          </ActionForm>
          <p className="muted" style={{ marginBottom: 0 }}>MatXchange keeps only the last 4 digits of any account or card.</p>
        </section>
      </div>
    </>
  );
}
