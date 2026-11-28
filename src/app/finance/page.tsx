import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, toCents, when } from "@/lib/format";
import Greeting from "@/components/Greeting";
import { type Method } from "@/components/PayCard";
import WalletStack from "@/components/wallet/WalletStack";
import Pocket from "@/components/wallet/Pocket";
import FlowChart from "@/components/wallet/FlowChart";
import TxIcon from "@/components/wallet/TxIcon";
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

export default async function Wallet({ searchParams }: { searchParams: Promise<{ k?: string; q?: string }> }) {
  const me = await requirePortal("/finance");
  const { k = "all", q: search = "" } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("wallet_entries").select("id, kind, amount_cents, description, reference, at, method_id").eq("org_id", me.org_id!).order("at", { ascending: false }).limit(60);
  if (k !== "all") q = q.eq("kind", k);
  if (search.trim()) q = q.or(`description.ilike.%${search.trim().replace(/[%,()]/g, "")}%,reference.ilike.%${search.trim().replace(/[%,()]/g, "")}%`);
  const since = new Date(); since.setMonth(since.getMonth() - 5, 1); since.setHours(0, 0, 0, 0);
  const [{ data: w }, { data: methods }, { data: entries }, { data: pending }, { data: hist }] = await Promise.all([
    db.from("v_wallet").select("*").eq("org_id", me.org_id!).maybeSingle(),
    db.from("payment_methods").select("*").eq("org_id", me.org_id!).eq("active", true).order("is_default", { ascending: false }).order("created_at"),
    q,
    db.from("payouts").select("id, amount_cents, status, created_at, collectors(full_name)").eq("org_id", me.org_id!).in("status", ["pending_approval", "approved", "queued"]).order("created_at").limit(8),
    db.from("wallet_entries").select("amount_cents, at").eq("org_id", me.org_id!).gte("at", since.toISOString()).limit(5000),
  ]);
  const ms = (methods ?? []) as Method[];
  const byId = new Map<string, Method>(ms.map((m) => [m.id, m] as const));
  const bal = Number(w?.balance_cents ?? 0);
  const inC = Number(w?.in_30d_cents ?? 0), outC = Number(w?.out_30d_cents ?? 0);
  type P = { id: string; amount_cents: number; status: string; created_at: string; collectors: { full_name: string } | null };
  const pend = (pending ?? []) as unknown as P[];
  const approvals = pend.filter((p) => p.status === "pending_approval").length;
  const runway = outC > 0 ? Math.max(0, Math.floor(bal / (outC / 30))) : null;

  // money out by month, for the chart
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(since); d.setMonth(since.getMonth() + i); return d; });
  const series = months.map((d) => ({
    label: d.toLocaleString("en-KE", { month: "short" }),
    value: ((hist ?? []) as { amount_cents: number; at: string }[]).filter((e) => { const t = new Date(e.at); return t.getMonth() === d.getMonth() && t.getFullYear() === d.getFullYear() && e.amount_cents < 0; })
      .reduce((a, e) => a - Number(e.amount_cents), 0),
  }));
  const es = (entries ?? []) as Entry[];
  const today = new Date().toDateString();
  const groups: [string, Entry[]][] = [["Today", es.filter((e) => new Date(e.at).toDateString() === today)], ["Earlier", es.filter((e) => new Date(e.at).toDateString() !== today)]];

  return (
    <>
      <Greeting name={me.full_name} description="Your payout float, payment methods and every shilling in and out.">
        <Link className="btn secondary" href="/finance/payouts">Payouts{approvals ? ` · ${approvals} to approve` : ""}</Link>
        <a className="btn" href="#topup">Record top-up</a>
      </Greeting>

      <div className="wallet-grid">
        <div className="wallet-side">
          <Pocket label="Payout float" amountCents={bal} caption={`${kes(Number(w?.committed_cents ?? 0))} committed to collectors`} cards={["card", "bank", "mpesa"]} />
          <div className="wallet-meta">
            <div><span>Money in, 30 days</span><b className="up">↑ {kes(inC)}</b></div>
            <div><span>Money out, 30 days</span><b className="down">↓ {kes(outC)}</b></div>
            <div><span>Currency</span><b>KES, Kenya shilling</b></div>
            <div><span>M-Pesa reports</span><b>{w?.provider_balance_cents != null ? kes(w.provider_balance_cents) : "Not connected"}</b></div>
          </div>
          {bal < Number(w?.committed_cents ?? 0) && <div className="banner" style={{ margin: 0 }}>Float is below what is already committed to collectors. Top up before approving more payouts.</div>}
          <h2 style={{ margin: ".5rem 0 0" }}>My wallets</h2>
          <WalletStack methods={ms} />
          {ms.filter((m) => !m.is_default).length > 0 && (
            <ActionForm action={makeDefault} submit="Make default" variant="secondary" className="inline">
              <select name="id" aria-label="Payment method">{ms.filter((m) => !m.is_default).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
            </ActionForm>
          )}
          <a className="addcard" href="#add-method">＋ Add M-Pesa, bank or card</a>
        </div>

        <section className="card">
          <div className="card-head">
            <h2>Payments</h2><span className="spacer" />
            <form className="searchbox" role="search">
              <input type="hidden" name="k" value={k} />
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input name="q" defaultValue={search} placeholder="Search" aria-label="Search payments" />
            </form>
          </div>
          <nav className="utabs" aria-label="Filter">
            {[["all", "All payments"], ["topup", "Top-ups"], ["payout", "Payouts"], ["fee", "Fees"], ["adjustment", "Adjustments"]].map(([key, label]) => (
              <Link key={key} href={`/finance?k=${key}`} aria-current={key === k ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
          {groups.map(([g, list]) => list.length > 0 && (
            <div key={g}>
              <div className="tx-group">{g}</div>
              <ul className="txl">
                {list.map((e) => {
                  const m = e.method_id ? byId.get(e.method_id) : undefined;
                  return (
                    <li key={e.id}>
                      <TxIcon kind={m?.kind ?? (e.amount_cents > 0 ? "in" : "out")} />
                      <div style={{ minWidth: 0 }}>
                        <div className="tx-t">{e.description}</div>
                        <div className="tx-s">{when(e.at)}{m ? ` · ${m.kind === "mpesa" ? "M-Pesa" : `•••• ${m.last4}`}` : ""}{e.reference ? ` · ${e.reference}` : ""}</div>
                      </div>
                      <div className={`tx-a ${e.amount_cents > 0 ? "in" : ""}`}>{e.amount_cents > 0 ? "+ " : "− "}{kes(Math.abs(e.amount_cents))}<small>{e.kind.replace("_", " ")}</small></div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {!es.length && <p className="empty">{search ? "No payments match your search." : "No transactions yet. Record your first float top-up below."}</p>}

          <div className="card-head" style={{ marginTop: "1.25rem" }}><h2>Upcoming payouts</h2><span className="spacer" /><Link href="/finance/payouts">See all</Link></div>
          <ul className="txl">
            {pend.map((p) => (
              <li key={p.id}>
                <TxIcon kind="mpesa" />
                <div style={{ minWidth: 0 }}><div className="tx-t">{p.collectors?.full_name ?? "Collector"}</div><div className="tx-s">{when(p.created_at)} · {p.status === "pending_approval" ? "Needs approval" : "Sending"}</div></div>
                <div className="tx-a">{kes(p.amount_cents)}</div>
              </li>
            ))}
            {!pend.length && <li style={{ display: "block" }} className="muted">Nothing waiting. New payouts appear here as yards weigh in.</li>}
          </ul>
        </section>
      </div>

      <div className="split" style={{ marginTop: "1.25rem" }}>
        <section className="card">
          <div className="card-head"><h2>Paid out by month</h2><span className="spacer" /><b>{kes(series[series.length - 1].value)}</b></div>
          <FlowChart points={series} format={(v) => kes(v)} />
        </section>
        <section className="card runway">
          <div>
            <span className="muted-l">Float runway</span>
            <b>{runway == null ? "No payouts yet" : `${runway} days`}</b>
            <span className="muted-l">at the last 30 days&apos; pace</span>
          </div>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="16" />
            <circle cx="60" cy="60" r="48" fill="none" stroke="url(#rw)" strokeWidth="16" strokeLinecap="round" pathLength="100"
              strokeDasharray={`${Math.min(100, ((runway ?? 0) / 30) * 100)} 100`} transform="rotate(-90 60 60)" />
            <defs><linearGradient id="rw"><stop offset="0" stopColor="#f0a556" /><stop offset="1" stopColor="#9a5418" /></linearGradient></defs>
            <text x="60" y="66" textAnchor="middle" fill="#fff" fontSize="20" fontWeight="800">{runway == null ? "—" : `${Math.min(100, Math.round(((runway ?? 0) / 30) * 100))}%`}</text>
          </svg>
        </section>
      </div>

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
