// Sends queued SMS (receipts, payment confirmations) through Africa's Talking.
// Called every minute by pg_cron. Auth: x-worker-token (Vault worker_token).
import { adminClient, configured, env, hasVaultToken, json } from "../_shared/util.ts";

const AT_URL = () =>
  env("AT_USERNAME") === "sandbox"
    ? "https://api.sandbox.africastalking.com/version1/messaging"
    : "https://api.africastalking.com/version1/messaging";

Deno.serve(async (req) => {
  if (!(await hasVaultToken(req, "worker_token"))) return json({ error: "unauthorized" }, 401);
  if (!configured("AT_USERNAME", "AT_API_KEY")) return json({ skipped: "Africa's Talking not configured; SMS stay queued" });
  const db = adminClient();
  const { data: queued } = await db.from("notifications").select("*").eq("status", "queued").order("created_at").limit(50);

  let sent = 0;
  for (const n of queued ?? []) {
    const form = new URLSearchParams({ username: env("AT_USERNAME"), to: `+${n.recipient}`, message: n.body });
    const from = Deno.env.get("AT_SENDER_ID");
    if (from) form.set("from", from);
    try {
      const res = await fetch(AT_URL(), {
        method: "POST",
        headers: { apiKey: env("AT_API_KEY"), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: form,
      });
      const body = await res.json();
      const r = body?.SMSMessageData?.Recipients?.[0];
      const ok = res.ok && r && (r.statusCode === 100 || r.statusCode === 101 || r.statusCode === 102);
      await db.from("notifications").update({
        status: ok ? "sent" : "failed", provider_ref: r?.messageId ?? null, error: ok ? null : JSON.stringify(body),
        sent_at: ok ? new Date().toISOString() : null,
      }).eq("id", n.id);
      if (ok) sent++;
    } catch (e) {
      await db.from("notifications").update({ status: "failed", error: String(e) }).eq("id", n.id);
    }
  }
  return json({ sent, attempted: queued?.length ?? 0 });
});
