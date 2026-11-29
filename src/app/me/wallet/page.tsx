import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, when } from "@/lib/format";
import PayCard, { type Method } from "@/components/PayCard";
import MethodFields from "@/components/wallet/MethodFields";
import ActionForm from "@/components/ActionForm";
import Status from "@/components/Status";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Wallet" };

async function addMethod(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const kind = String(f.get("kind"));
  const mobile = kind === "mpesa" || kind === "airtel";
  let digits = String(f.get("number") ?? "").replace(/\D/g, "");
  if (mobile) {
    if (digits.length < 9) return { error: "Enter your phone number." };
    digits = "254" + digits.replace(/^(254|0)/, "");
  } else if (digits.length < 4) return { error: "Enter the account or card number." };
  if (kind === "card" && !f.get("provider")) return { error: "We couldn't recognise that card. Check the number." };
  const db = await supabaseServer();
  const { error } = await db.from("user_payout_methods").insert({
    kind, holder_name: f.get("holder_name") || null, phone: mobile ? digits : null, last4: mobile ? null : digits.slice(-4),
    provider: f.get("provider") || (kind === "mpesa" ? "Safaricom" : kind === "airtel" ? "Airtel" : null),
    issuer: f.get("issuer") || null, expiry: f.get("expiry") || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/me/wallet");
  return { ok: "Payment method added. Show it to the yard so they pay you this way." };
}

async function removeMethod(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("user_payout_methods").delete().eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/me/wallet");
  return { ok: "Removed" };
}

async function makeDefault(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  await db.from("user_payout_methods").update({ is_default: false }).neq("id", String(f.get("id")));
  const { error } = await db.from("user_payout_methods").update({ is_default: true }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/me/wallet");
  return { ok: "Default set" };
}

type CP = { id: string; payout_method: string; mpesa_phone: string | null; phone: string; bank_name: string | null; bank_account_last4: string | null; card_brand: string | null; organizations: { name: string } | null };
type UM = { id: string; kind: Method["kind"]; provider: string | null; issuer: string | null; holder_name: string | null; last4: string | null; phone: string | null; expiry: string | null; is_default: boolean };
type P = { id: string; amount_cents: number; status: string; mpesa_receipt: string | null; paid_at: string | null; created_at: string; phone: string; collector_id: string; organizations: { name: string } | null };
type Card = { m: Method; own: boolean; by: string; match: (p: P) => boolean };

export default async function Wallet({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requirePortal("/me");
  const { m: pick } = await searchParams;
  const db = await supabaseServer();
  const [{ data: regs }, { data: mine }, { data: pays }] = await Promise.all([
    db.from("collectors").select("id, payout_method, mpesa_phone, phone, bank_name, bank_account_last4, card_brand, organizations(name)").eq("active", true),
    db.from("user_payout_methods").select("*").order("created_at"),
    db.from("payouts").select("id, amount_cents, status, mpesa_receipt, paid_at, created_at, phone, collector_id, organizations(name)").order("created_at", { ascending: false }).limit(500),
  ]);
  const ps = (pays ?? []) as unknown as P[];
  const digits = (s: string | null) => (s ?? "").replace(/\D/g, "");

  const cards: Card[] = [
    ...((regs ?? []) as unknown as CP[]).map((c): Card => {
      const kind = (["mpesa", "airtel", "bank", "card"].includes(c.payout_method) ? c.payout_method : "mpesa") as Method["kind"];
      return {
        own: false, by: c.organizations?.name ?? "your yard", match: (p) => p.collector_id === c.id,
        m: { id: c.id, kind, label: me.full_name ?? "My account", holder_name: me.full_name, provider: kind === "card" ? c.card_brand : kind === "bank" ? c.bank_name : null,
          issuer: kind === "card" ? c.bank_name : null, last4: c.bank_account_last4, shortcode: kind === "mpesa" || kind === "airtel" ? c.mpesa_phone ?? c.phone : null,
          branch: null, expiry: null, is_default: false },
      };
    }),
    ...((mine ?? []) as UM[]).map((u): Card => ({
      own: true, by: "you", match: (p) => !!u.phone && digits(p.phone) === digits(u.phone) && (u.kind === "mpesa" || u.kind === "airtel"),
      m: { id: u.id, kind: u.kind, label: me.full_name ?? "My account", holder_name: u.holder_name ?? me.full_name, provider: u.provider, issuer: u.issuer,
        last4: u.last4, shortcode: u.phone, branch: null, expiry: u.expiry, is_default: u.is_default },
    })),
  ];
  const sel = cards.find((c) => c.m.id === pick) ?? cards[0];
  const tx = sel ? ps.filter(sel.match) : [];
  const received = tx.filter((p) => p.status === "paid").reduce((a, p) => a + Number(p.amount_cents), 0);
  const pending = tx.filter((p) => !["paid", "failed", "cancelled"].includes(p.status)).reduce((a, p) => a + Number(p.amount_cents), 0);
  const month = tx.filter((p) => p.status === "paid" && Date.parse(p.paid_at ?? p.created_at) > Date.now() - 30 * 864e5).reduce((a, p) => a + Number(p.amount_cents), 0);

  return (
    <>
      <div className="crumbs"><Link href="/me">My earnings</Link><span>›</span><span>Wallet</span></div>
      <header className="wl-head">
        <div><h1>Wallet</h1><p className="muted">How you get paid. Tap a card to see what came in through it.</p></div>
        <a className="btn" href="#add">{cards.length ? "Add another" : "Add a payment method"}</a>
      </header>

      <div className="wl-cards">
        {cards.map((c) => (
          <Link key={c.m.id} href={`/me/wallet?m=${c.m.id}`} scroll={false} className="wl-card" aria-current={sel?.m.id === c.m.id ? "true" : undefined}>
            <PayCard m={c.m} selected={sel?.m.id === c.m.id} />
            <span className="wl-by">{(!c.own || c.m.is_default) && <em className="wl-inuse">In use</em>}{c.own ? (c.m.is_default ? "your default, added by you" : "Added by you") : `${c.by} pays you here`}</span>
          </Link>
        ))}
        {!cards.length && <div className="card empty">No payment methods yet. Add your M-Pesa or Airtel Money number below.</div>}
      </div>

      {sel && (
        <section className="card wl-detail">
          <div className="wl-sum">
            <div><span>Received through this {sel.m.kind === "card" ? "card" : sel.m.kind === "bank" ? "account" : "line"}</span><b>{kes(received)}</b></div>
            <div><span>Last 30 days</span><b>{kes(month)}</b></div>
            <div><span>On the way</span><b>{kes(pending)}</b></div>
            <div><span>Payments</span><b>{tx.length}</b></div>
          </div>
          <div className="card-head" style={{ marginTop: "1.2rem" }}>
            <h2>Transactions</h2><span className="spacer" />
            {sel.own && (
              <div className="row" style={{ gap: ".5rem" }}>
                {!sel.m.is_default && <ActionForm action={makeDefault} submit="Make default" variant="secondary"><input type="hidden" name="id" value={sel.m.id} /></ActionForm>}
                <ActionForm action={removeMethod} submit="Remove" variant="danger" confirm="Remove this payment method? Payments already made stay in your history.">
                  <input type="hidden" name="id" value={sel.m.id} />
                </ActionForm>
              </div>
            )}
          </div>
          <ul className="txl">
            {tx.slice(0, 60).map((p) => (
              <li key={p.id}>
                <span className={`tx-ico ${p.status === "paid" ? "in" : p.status === "failed" ? "bad" : "wait"}`} aria-hidden="true">{p.status === "paid" ? "↓" : p.status === "failed" ? "!" : "…"}</span>
                <div>
                  <b>{p.organizations?.name ?? "Payment"}</b>
                  <span className="cell-sub">{when(p.paid_at ?? p.created_at)}{p.mpesa_receipt ? ` · ${p.mpesa_receipt}` : ""}</span>
                </div>
                <div className="tx-amt">
                  <b className={p.status === "paid" ? "up" : undefined}>+{kes(p.amount_cents)}</b>
                  <Status s={p.status} />
                </div>
              </li>
            ))}
            {!tx.length && <li className="muted">{sel.own && (sel.m.kind === "bank" || sel.m.kind === "card")
              ? "Nothing yet. Ask the yard to pay you to this account and payments will show here."
              : "No payments through this method yet."}</li>}
          </ul>
        </section>
      )}

      {cards.length ? (
        <details className="card wl-add" id="add">
          <summary><b>Add another way to get paid</b><span className="muted">You already get paid through {cards.length === 1 ? "the card above" : `${cards.length} methods`}. Add one only if you want a second option.</span></summary>
          <ActionForm action={addMethod} submit="Save payment method" className="mf-form">
            <MethodFields holder={me.full_name} />
          </ActionForm>
        </details>
      ) : (
        <section className="card" id="add">
          <h2 style={{ marginTop: 0 }}>Add a payment method</h2>
          <ActionForm action={addMethod} submit="Save payment method" className="mf-form">
            <MethodFields holder={me.full_name} />
          </ActionForm>
        </section>
      )}
    </>
  );
}
