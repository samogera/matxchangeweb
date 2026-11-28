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
  // Website contact form: a copy to the team inbox and a thank-you to the sender.
  const inbox = Deno.env.get("CONTACT_INBOX") ?? "hello@matxchange.co.ke";
  const { data: msgs } = await db.from("contact_messages").select("*").or("forwarded_at.is.null,acked_at.is.null")
    .gte("created_at", new Date(Date.now() - 2 * 864e5).toISOString()).order("created_at").limit(20);
  let contacts = 0;
  for (const m of (msgs ?? []) as Record<string, string | null>[]) {
    const patch: Record<string, string | null> = {};
    try {
      if (!m.forwarded_at) {
        const rows = [["Topic", m.topic], ["Role", m.role], ["Name", m.name], ["Email", m.email], ["Phone", m.phone], ["Company", m.company]]
          .filter(([, v]) => v).map(([k, v]) => `<b>${k}:</b> ${esc(String(v))}`).join("<br>");
        await sendEmail(inbox, `Website: ${m.topic ?? "New message"} from ${m.name}`, {
          preheader: (m.message ?? "").slice(0, 120), heading: m.topic ?? "New website message",
          intro: `${rows}<br><br>${esc(m.message ?? "").replace(/\n/g, "<br>")}`,
          button: { label: "Open the inbox", url: `${siteUrl()}/admin/messages` },
          footnote: "Reply to this email to answer the sender directly.",
        }, { category: "contact" }, m.email ?? undefined);
        patch.forwarded_at = new Date().toISOString();
      }
      if (!m.acked_at && m.email) {
        const first = (m.name ?? "").split(" ")[0];
        await sendEmail(m.email, "We got your message · MatXchange", {
          preheader: "Thanks for reaching out. We reply within one working day.", heading: `Thanks${first ? `, ${first}` : ""}. We got your message.`,
          intro: `Someone from the MatXchange team will reply within one working day.${m.topic ? ` You asked about <b>${esc(m.topic)}</b>.` : ""}<br><br>Here's what you sent:<br><i>${esc(m.message ?? "")}</i>`,
          button: { label: "Visit MatXchange", url: siteUrl() },
          footnote: "You're getting this because you used the contact form on matxchange.co.ke. Just reply to this email if you want to add anything.",
        }, { category: "contact_ack" });
        patch.acked_at = new Date().toISOString();
      }
      contacts++;
    } catch (e) { patch.email_error = String(e).slice(0, 500); }
    if (Object.keys(patch).length) await db.from("contact_messages").update(patch).eq("id", m.id);
  }
  return json({ sent, skipped, failed, contacts });
});
