// Emails in-app notifications through Resend, respecting each person's email settings.
// Called every minute by pg_cron. Auth: x-worker-token (Vault worker_token).
import { adminClient, hasVaultToken, json } from "../_shared/util.ts";
import { esc, sendEmail, siteUrl } from "../_shared/email.ts";

const SUBJECT_PREFIX: Record<string, string> = { payouts: "", trips: "", reports: "", account: "", marketplace: "", admin: "[Admin] " };

Deno.serve(async (req) => {
  if (!(await hasVaultToken(req, "worker_token"))) return json({ error: "unauthorized" }, 401);
  if (!Deno.env.get("RESEND_API_KEY")) return json({ skipped: "RESEND_API_KEY not set; notifications stay in-app" });
  const db = adminClient();
  const { data, error } = await db.rpc("pending_notification_emails", { p_limit: 40 });
  if (error) return json({ error: error.message }, 500);

  let sent = 0, skipped = 0, failed = 0;
  for (const n of (data ?? []) as { id: number; email: string | null; full_name: string | null; category: string; title: string; body: string | null; link: string | null; wants: boolean }[]) {
    if (!n.wants || !n.email) {
      await db.from("user_notifications").update({ email_status: "skipped" }).eq("id", n.id); skipped++; continue;
    }
    const first = (n.full_name ?? "").split(" ")[0];
    try {
      await sendEmail(n.email, `${SUBJECT_PREFIX[n.category] ?? ""}${n.title}`, {
        preheader: n.body ?? n.title,
        heading: n.title,
        intro: `${first ? `Hi ${esc(first)},<br><br>` : ""}${esc(n.body ?? "")}`,
        button: n.link ? { label: n.category === "admin" ? "Open admin" : "Open MatXchange", url: siteUrl() + n.link } : undefined,
        footnote: "You're getting this because of your MatXchange notification settings. Change them any time in your profile.",
      }, { category: n.category });
      await db.from("user_notifications").update({ email_status: "sent", emailed_at: new Date().toISOString() }).eq("id", n.id); sent++;
    } catch (e) {
      await db.from("user_notifications").update({ email_status: "failed", email_error: String(e).slice(0, 500) }).eq("id", n.id); failed++;
    }
  }
  return json({ sent, skipped, failed });
});
