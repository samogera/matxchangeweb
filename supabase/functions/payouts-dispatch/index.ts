// Sends queued collector payouts to M-Pesa through Paystack Transfers.
// Called every minute by pg_cron and right after a weigh-in by the yard screen.
// Auth: x-worker-token (Vault worker_token, sent by pg_cron), or a signed-in user (it only nudges the queue; it never picks amounts).
// The result arrives by webhook (transfer.success / failed / reversed) at the `paystack` function.
// Paystack Transfers must have OTP turned off (Settings > Preferences) so the API can send without a code.
import { adminClient, cors, hasVaultToken, json, userClient } from "../_shared/util.ts";

const API = "https://api.paystack.co";
const secret = () =>
  Deno.env.get("PAYSTACK_MODE") === "test"
    ? Deno.env.get("PAYSTACK_SECRET_KEY_TEST") ?? Deno.env.get("PAYSTACK_SECRET_KEY") ?? ""
    : Deno.env.get("PAYSTACK_SECRET_KEY_LIVE") ?? Deno.env.get("PAYSTACK_SECRET_KEY") ?? Deno.env.get("PAYSTACK_SECRET_KEY_TEST") ?? "";
const RETRY_MINUTES = [1, 5, 30];

async function ps<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(API + path, { method: "POST", headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.status) throw new Error(j.message ?? `Paystack error ${r.status}`);
  return j.data as T;
}

// Paystack's Kenya M-Pesa transfer fee, carried by the yard so the collector gets the full amount.
const transferFeeCents = (amountCents: number) => (amountCents <= 150_000 ? 2_000 : amountCents <= 2_000_000 ? 4_000 : 6_000);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  if (!(await hasVaultToken(req, "worker_token"))) {
    const { data } = await userClient(req).auth.getUser();
    if (!data.user) return json({ error: "unauthorized" }, 401);
  }
  if (!secret()) return json({ skipped: "Paystack key not set yet; payouts stay queued" });

  const db = adminClient();
  const { data: claimed, error } = await db.rpc("claim_payouts", { p_limit: 20 });
  if (error) return json({ error: error.message }, 500);

  const results = [];
  for (const p of claimed ?? []) {
    try {
      const { data: col } = await db.from("collections").select("receipt_no").eq("id", p.collection_id).single();
      const { data: c } = await db.from("collectors").select("id, full_name, paystack_recipient").eq("id", p.collector_id).single();
      const phone = String(p.phone ?? "").replace(/\D/g, "").replace(/^0/, "254");
      if (!/^254\d{9}$/.test(phone)) throw new Error("collector's mobile money number looks wrong");
      let recipient = c?.paystack_recipient as string | null;
      if (!recipient) {
        const r = await ps<{ recipient_code: string }>("/transferrecipient", {
          type: "mobile_money", name: c?.full_name ?? "Collector", account_number: phone, bank_code: "MPESA", currency: "KES",
        });
        recipient = r.recipient_code;
        await db.from("collectors").update({ paystack_recipient: recipient }).eq("id", p.collector_id);
      }
      const request = { source: "balance", amount: Number(p.amount_cents), recipient, currency: "KES", reference: p.originator_conversation_id, reason: `MatXchange receipt ${col?.receipt_no ?? ""}`.trim() };
      const t = await ps<{ status: string; transfer_code: string }>("/transfer", request);
      await db.from("payout_attempts").insert({ payout_id: p.id, org_id: p.org_id, originator_conversation_id: p.originator_conversation_id, request, ack: t });
      await db.from("payouts").update({ conversation_id: t.transfer_code }).eq("id", p.id);
      if (t.status === "success") {
        await db.rpc("record_transfer_result", { p_reference: p.originator_conversation_id, p_ok: true, p_desc: "Sent", p_transfer_code: t.transfer_code, p_fee_cents: transferFeeCents(Number(p.amount_cents)), p_raw: t });
      } else if (t.status === "otp") {
        await requeueOrFail(db, p, "Paystack is asking for an OTP. Turn off OTP for transfers in Paystack settings.");
      }
      results.push({ id: p.id, status: t.status });
    } catch (e) {
      await requeueOrFail(db, p, (e as Error).message);
      results.push({ id: p.id, error: (e as Error).message });
    }
  }
  return json({ processed: results.length, results });
});

// deno-lint-ignore no-explicit-any
async function requeueOrFail(db: any, p: any, reason: string) {
  const wait = RETRY_MINUTES[p.attempts - 1];
  if (wait !== undefined) {
    await db.from("payouts").update({ status: "queued", result_desc: reason, next_attempt_at: new Date(Date.now() + wait * 60_000).toISOString() }).eq("id", p.id).eq("status", "processing");
  } else {
    await db.from("payouts").update({ status: "failed", result_desc: reason }).eq("id", p.id).eq("status", "processing");
  }
}
