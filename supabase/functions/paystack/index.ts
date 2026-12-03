// Paystack checkout for MatXchange: card and mobile money, in KES.
//
//   POST {action:"lookup", token}                         -> public invoice details for /pay/<token>
//   POST {action:"init", purpose, ...}                    -> starts a checkout, returns Paystack's page URL
//   POST {action:"verify", reference}                     -> re-checks a payment with Paystack and records it
//   POST from Paystack with x-paystack-signature          -> webhook; same re-check before anything is recorded
//
// The secret key never leaves Supabase. Nothing is marked paid on the word of the browser or the webhook
// body alone: every payment is confirmed with Paystack's verify API first.
// Deploy with verify_jwt off (Paystack and the public pay page send no Supabase JWT); callers are checked here.
import { adminClient, cors, json, userClient } from "../_shared/util.ts";

const API = "https://api.paystack.co";
const secret = () =>
  Deno.env.get("PAYSTACK_MODE") === "test"
    ? Deno.env.get("PAYSTACK_SECRET_KEY_TEST") ?? Deno.env.get("PAYSTACK_SECRET_KEY") ?? ""
    : Deno.env.get("PAYSTACK_SECRET_KEY_LIVE") ?? Deno.env.get("PAYSTACK_SECRET_KEY") ?? Deno.env.get("PAYSTACK_SECRET_KEY_TEST") ?? "";
const SITES = ["https://matxchange.co.ke", "https://www.matxchange.co.ke", "http://localhost:3000"];

async function ps<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.status) throw new Error(j.message ?? `Paystack error ${r.status}`);
  return j.data as T;
}

async function hmac512(key: string, body: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Tx = { id: number; status: string; reference: string; amount: number; currency: string; channel: string | null; fees: number | null; gateway_response: string | null; paid_at: string | null };

async function confirm(reference: string) {
  const tx = await ps<Tx>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (tx.currency !== "KES") throw new Error("wrong currency");
  const { data, error } = await adminClient().rpc("apply_payment", {
    p_reference: reference, p_status: tx.status, p_amount_cents: tx.amount, p_fee_cents: tx.fees ?? null,
    p_channel: tx.channel, p_paystack_id: tx.id, p_response: tx.gateway_response, p_paid_at: tx.paid_at,
  });
  if (error) throw new Error(error.message);
  return data as { ok: boolean; status: string; purpose: string; target_id: string };
}

const ref = (p: string) => `MX-${p}-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

// Public details for a pay link: a client invoice or a plan invoice.
async function lookup(token: string) {
  if (!/^[a-f0-9]{40,80}$/.test(token)) return null;
  const db = adminClient();
  const { data: ci } = await db.from("client_invoices")
    .select("id, number, bill_to_name, bill_to_email, items, subtotal_cents, tax_cents, tax_pct, total_cents, issued_on, due_on, status, notes, org_id, organizations(name, logo_path, email, phone)")
    .eq("pay_token", token).maybeSingle();
  if (ci) {
    const o = ci.organizations as unknown as { name: string; logo_path: string | null; email: string | null; phone: string | null };
    return { kind: "client_invoice", id: ci.id, number: ci.number, from: o?.name, from_email: o?.email, from_phone: o?.phone, logo_path: o?.logo_path, org_id: ci.org_id,
      to: ci.bill_to_name, email: ci.bill_to_email, items: ci.items, subtotal_cents: ci.subtotal_cents, tax_cents: ci.tax_cents, tax_pct: ci.tax_pct,
      total_cents: ci.total_cents, issued_on: ci.issued_on, due_on: ci.due_on, paid: ci.status === "paid", cancelled: ci.status === "void", notes: ci.notes };
  }
  const { data: pr } = await db.from("plan_requests").select("id, plan, billing, status, invoice_no, amount_cents, due_on, invoiced_at, org_id, organizations(name, email)").eq("pay_token", token).maybeSingle();
  if (pr && pr.amount_cents) {
    const o = pr.organizations as unknown as { name: string; email: string | null };
    const plan = pr.plan[0].toUpperCase() + pr.plan.slice(1);
    return { kind: "plan", id: pr.id, number: pr.invoice_no, from: "MATXCHANGE LTD", from_email: "hello@matxchange.co.ke", from_phone: "+254794984941", logo_path: null, org_id: pr.org_id,
      to: o?.name, email: o?.email, items: [{ description: `MatXchange ${plan} plan, ${pr.billing}`, qty: 1, unit_cents: pr.amount_cents }],
      subtotal_cents: pr.amount_cents, tax_cents: 0, tax_pct: 0, total_cents: pr.amount_cents, issued_on: pr.invoiced_at?.slice(0, 10), due_on: pr.due_on,
      paid: pr.status === "paid", cancelled: pr.status === "cancelled", notes: null };
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text();
  const off = () => json({ error: "Online payments aren't switched on yet. Please pay using the details on the invoice." }, 503);

  // Webhook from Paystack.
  const sig = req.headers.get("x-paystack-signature");
  if (sig) {
    if (!secret()) return off();
    if ((await hmac512(secret(), raw)) !== sig) return json({ error: "bad signature" }, 401);
    const ev = JSON.parse(raw) as { event?: string; data?: { reference?: string; transfer_code?: string; amount?: number; reason?: string } };
    if (ev.data?.reference && /^transfer\.(success|failed|reversed)$/.test(ev.event ?? "")) {
      // A collector payout finished. The yard's float carries Paystack's transfer fee.
      const ok = ev.event === "transfer.success";
      const amt = Number(ev.data.amount ?? 0);
      const fee = amt <= 150_000 ? 2_000 : amt <= 2_000_000 ? 4_000 : 6_000;
      const { error } = await adminClient().rpc("record_transfer_result", {
        p_reference: ev.data.reference, p_ok: ok, p_desc: ok ? "Sent" : ev.event === "transfer.reversed" ? "Reversed by Paystack" : "Paystack could not send it",
        p_transfer_code: ev.data.transfer_code ?? null, p_fee_cents: ok ? fee : null, p_raw: ev,
      });
      if (error) console.error("record_transfer_result", error.message);
      return json({ received: true });
    }
    if (ev.data?.reference && /^charge\./.test(ev.event ?? "")) {
      try { await confirm(ev.data.reference); } catch (e) { console.error("webhook confirm", ev.data.reference, (e as Error).message); }
    }
    return json({ received: true });
  }

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return json({ error: "bad request" }, 400); }
  const action = String(body.action ?? "");

  try {
    if (action === "lookup") {
      const inv = await lookup(String(body.token ?? ""));
      return inv ? json(inv) : json({ error: "This payment link isn't valid." }, 404);
    }

    if ((action === "verify" || action === "init") && !secret()) return off();
    if (action === "verify") {
      const reference = String(body.reference ?? "");
      if (!/^MX-[A-Z]+-[A-Z0-9-]+$/.test(reference)) return json({ error: "bad reference" }, 400);
      return json(await confirm(reference));
    }

    if (action === "init") {
      const purpose = String(body.purpose ?? "");
      const back = String(body.callback_url ?? "");
      if (!SITES.some((s) => back.startsWith(s + "/"))) return json({ error: "bad return address" }, 400);
      const db = adminClient();
      let row: { purpose: string; target_id: string | null; org_id: string | null; payer_org_id: string | null; amount_cents: number; email: string; created_by: string | null; label: string };

      if (purpose === "client_invoice" || purpose === "plan") {
        const inv = await lookup(String(body.token ?? ""));
        if (!inv) return json({ error: "This payment link isn't valid." }, 404);
        if (inv.paid) return json({ error: "This invoice is already paid." }, 409);
        if ((inv as { cancelled?: boolean }).cancelled) return json({ error: "This invoice was cancelled." }, 409);
        const email = String(body.email || inv.email || "").trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Enter an email address for the receipt." }, 400);
        row = { purpose: inv.kind, target_id: inv.id, org_id: inv.kind === "plan" ? null : inv.org_id, payer_org_id: inv.kind === "plan" ? inv.org_id : null,
          amount_cents: Number(inv.total_cents), email, created_by: null, label: `Invoice ${inv.number}` };
      } else {
        // Signed-in payments: the caller's own token decides what they can see and pay.
        const u = userClient(req);
        const { data: auth } = await u.auth.getUser();
        if (!auth.user) return json({ error: "Please sign in again." }, 401);
        const { data: me } = await u.from("profiles").select("org_id, role").eq("id", auth.user.id).maybeSingle();
        if (!me?.org_id) return json({ error: "Your account isn't linked to an organization." }, 403);

        if (purpose === "order_invoice") {
          const { data: inv } = await u.from("invoices").select("id, org_id, invoice_no, amount_cents, status, sales_orders(buyer_org_id)").eq("id", String(body.target_id ?? "")).maybeSingle();
          const buyer = (inv?.sales_orders as unknown as { buyer_org_id: string } | null)?.buyer_org_id;
          if (!inv || buyer !== me.org_id) return json({ error: "Invoice not found." }, 404);
          if (inv.status !== "unpaid") return json({ error: "This invoice is already settled." }, 409);
          row = { purpose, target_id: inv.id, org_id: inv.org_id, payer_org_id: me.org_id, amount_cents: Number(inv.amount_cents), email: auth.user.email ?? "", created_by: auth.user.id, label: `Invoice ${inv.invoice_no}` };
        } else if (purpose === "wallet_topup") {
          if (!["org_admin", "finance"].includes(me.role)) return json({ error: "Only an admin or finance person can top up the wallet." }, 403);
          const cents = Math.round(Number(body.amount_kes) * 100);
          if (!(cents >= 10000 && cents <= 100_000_000)) return json({ error: "Top up between KES 100 and KES 1,000,000." }, 400);
          row = { purpose, target_id: null, org_id: me.org_id, payer_org_id: me.org_id, amount_cents: cents, email: auth.user.email ?? "", created_by: auth.user.id, label: "Wallet top-up" };
        } else return json({ error: "Unknown payment." }, 400);
        if (!row.email) return json({ error: "Add an email to your account first." }, 400);
      }

      const reference = ref(row.purpose === "client_invoice" ? "INV" : row.purpose === "order_invoice" ? "ORD" : row.purpose === "plan" ? "PLAN" : "TOP");
      const { label, ...ins } = row;
      const { error } = await db.from("payments").insert({ ...ins, reference });
      if (error) throw new Error(error.message);
      const sep = back.includes("?") ? "&" : "?";
      const init = await ps<{ authorization_url: string }>("/transaction/initialize", {
        method: "POST",
        body: JSON.stringify({
          email: row.email, amount: row.amount_cents, currency: "KES", reference,
          callback_url: `${back}${sep}reference=${reference}`, channels: ["card", "mobile_money"],
          metadata: { purpose: row.purpose, target_id: row.target_id, org_id: row.org_id, custom_fields: [{ display_name: "For", variable_name: "for", value: label }] },
        }),
      });
      return json({ url: init.authorization_url, reference });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error(action, (e as Error).message);
    return json({ error: "Paystack couldn't be reached. Try again in a minute." }, 502);
  }
});
