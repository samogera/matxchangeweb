// Sends queued payouts to M-Pesa B2C.
// Called every minute by pg_cron (migration 4) and right after a weigh-in by the yard screen.
// Auth: x-worker-token (Vault worker_token, sent by pg_cron), or a signed-in user (it only nudges the queue; it never picks amounts).
import { adminClient, configured, cors, hasVaultToken, json, userClient } from "../_shared/util.ts";
import { sendB2C } from "../_shared/daraja.ts";

const RETRY_MINUTES = [1, 5, 30]; // ack failures only; a result failure needs a person to retry

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  if (!(await hasVaultToken(req, "worker_token"))) {
    const { data } = await userClient(req).auth.getUser();
    if (!data.user) return json({ error: "unauthorized" }, 401);
  }

  const DARAJA = ["DARAJA_CONSUMER_KEY", "DARAJA_CONSUMER_SECRET", "DARAJA_B2C_SHORTCODE", "DARAJA_INITIATOR_NAME", "DARAJA_SECURITY_CREDENTIAL"];
  if (!configured(...DARAJA)) return json({ skipped: "Daraja credentials not set yet; payouts stay queued" });

  const db = adminClient();
  const { data: claimed, error } = await db.rpc("claim_payouts", { p_limit: 20 });
  if (error) return json({ error: error.message }, 500);

  const results = [];
  for (const p of claimed ?? []) {
    const { data: col } = await db.from("collections").select("receipt_no").eq("id", p.collection_id).single();
    try {
      const { accepted, ack, request } = await sendB2C({
        originatorConversationId: p.originator_conversation_id,
        phone: p.phone,
        amountKes: Math.floor(p.amount_cents / 100),
        remarks: `MatXchange receipt ${col?.receipt_no ?? ""}`,
        occasion: col?.receipt_no,
      });
      await db.from("payout_attempts").insert({
        payout_id: p.id, org_id: p.org_id, originator_conversation_id: p.originator_conversation_id, request, ack,
      });
      if (accepted) {
        await db.from("payouts").update({ conversation_id: ack.ConversationID }).eq("id", p.id);
      } else {
        await requeueOrFail(db, p, ack.errorMessage ?? ack.ResponseDescription ?? "rejected by Daraja");
      }
      results.push({ id: p.id, accepted });
    } catch (e) {
      await requeueOrFail(db, p, String(e));
      results.push({ id: p.id, accepted: false, error: String(e) });
    }
  }
  return json({ processed: results.length, results });
});

// deno-lint-ignore no-explicit-any
async function requeueOrFail(db: any, p: any, reason: string) {
  const wait = RETRY_MINUTES[p.attempts - 1];
  if (wait !== undefined) {
    await db.from("payouts").update({
      status: "queued", result_desc: reason, next_attempt_at: new Date(Date.now() + wait * 60_000).toISOString(),
    }).eq("id", p.id).eq("status", "processing");
  } else {
    await db.from("payouts").update({ status: "failed", result_desc: reason }).eq("id", p.id).eq("status", "processing");
  }
}
