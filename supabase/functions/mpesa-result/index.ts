// Daraja ResultURL and QueueTimeOutURL for B2C.
// Daraja does not sign callbacks, so the URL carries a long random token kept in Vault (daraja_callback_token).
// Deploy with --no-verify-jwt (Safaricom sends no Supabase JWT).
import { adminClient, hasVaultToken, json } from "../_shared/util.ts";

Deno.serve(async (req) => {
  if (!(await hasVaultToken(req, "daraja_callback_token"))) return json({ ResultCode: 1, ResultDesc: "unauthorized" }, 401);

  const kind = new URL(req.url).searchParams.get("kind");
  const body = await req.json().catch(() => null);
  const r = body?.Result;
  if (!r?.OriginatorConversationID) return json({ ResultCode: 0, ResultDesc: "ignored" });

  const db = adminClient();

  if (kind === "timeout") {
    // A timeout does NOT mean the money did not move. Keep it "processing";
    // the nightly reconcile (Transaction Status query) settles it. Just log it.
    await db.from("payout_attempts").update({ result: body }).eq("originator_conversation_id", r.OriginatorConversationID);
    return json({ ResultCode: 0, ResultDesc: "Accepted" });
  }

  const { error } = await db.rpc("record_payout_result", {
    p_originator: r.OriginatorConversationID,
    p_conversation: r.ConversationID ?? null,
    p_result_code: Number(r.ResultCode),
    p_result_desc: r.ResultDesc ?? null,
    p_receipt: r.TransactionID ?? null,
    p_raw: body,
  });
  if (error) console.error("record_payout_result", error.message, JSON.stringify(body));
  // Always 200 so Safaricom does not keep retrying; errors are in the logs.
  return json({ ResultCode: 0, ResultDesc: "Accepted" });
});
