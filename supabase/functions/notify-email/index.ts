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
  // Website contact form: forwarded to the team inbox only (no email to the sender).
  const inbox = Deno.env.get("CONTACT_INBOX") ?? "hello@matxchange.co.ke";
  const { data: msgs } = await db.from("contact_messages").select("*").is("forwarded_at", null)
    .gte("created_at", new Date(Date.now() - 2 * 864e5).toISOString()).order("created_at").limit(20);
  let contacts = 0;
  for (const m of (msgs ?? []) as Record<string, string | null>[]) {
    const patch: Record<string, string | null> = {};
    try {
      if (!m.forwarded_at) {
        const topics = (m.topic ?? "General enquiry").split("; ").filter(Boolean);
        const chips = topics.map((t) => `<span style="display:inline-block;margin:0 6px 6px 0;padding:6px 12px;border-radius:999px;background:#EEF4EC;border:1px solid #CFE3D2;color:#2F5A33;font:600 12.5px/1.2 Helvetica,Arial,sans-serif">${esc(t)}</span>`).join("");
        const row = (k: string, v: string | null, href?: string) => v ? `<tr><td style="padding:10px 0;border-bottom:1px solid #F0ECE5;color:#8A8477;font:600 12px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;width:110px;vertical-align:top">${k}</td><td style="padding:10px 0;border-bottom:1px solid #F0ECE5;color:#1C1A17;font:500 15px/1.5 Helvetica,Arial,sans-serif">${href ? `<a href="${esc(href)}" style="color:#1C1A17">${esc(v)}</a>` : esc(v)}</td></tr>` : "";
        const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 4px">${row("Name", m.name)}${row("Role", m.role)}${row("Company", m.company)}${row("Email", m.email, m.email ? `mailto:${m.email}` : undefined)}${row("Phone", m.phone, m.phone ? `tel:${m.phone}` : undefined)}</table>`;
        const msg = m.message && m.message !== m.topic ? `<div style="margin-top:18px;padding:16px 18px;border-radius:14px;background:#F7F4EE;border:1px solid #EAE4D8;color:#1C1A17;font:400 15px/1.65 Helvetica,Arial,sans-serif">${esc(m.message).replace(/\n/g, "<br>")}</div>` : "";
        const reply = m.email ? `mailto:${m.email}?subject=${encodeURIComponent("Re: your message to MatXchange")}` : m.phone ? `tel:${m.phone}` : `${siteUrl()}/admin/messages`;
        await sendEmail(inbox, `New enquiry: ${topics[0]}${topics.length > 1 ? ` +${topics.length - 1}` : ""} · ${m.name}`, {
          preheader: `${m.name}${m.company ? `, ${m.company}` : ""} · ${topics.join(", ")}`,
          heading: `New enquiry from ${m.name}`,
          intro: `<div style="margin-bottom:10px">${chips}</div>${table}${msg}`,
          button: { label: m.email ? `Reply to ${(m.name ?? "").split(" ")[0] || "sender"}` : m.phone ? `Call ${m.phone}` : "Open the inbox", url: reply },
          after: `Also in your <a href="${siteUrl()}/admin/messages" style="color:#8A5A2E">MatXchange inbox</a>, where you can mark it replied.`,
          footnote: `Received ${new Date(m.created_at ?? Date.now()).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" })} from the contact form on matxchange.co.ke. Replying to this email answers ${m.email ? m.name : "the team"} directly.`,
        }, { category: "contact" }, m.email ?? undefined);
        patch.forwarded_at = new Date().toISOString();
      }
      contacts++;
    } catch (e) { patch.email_error = String(e).slice(0, 500); }
    if (Object.keys(patch).length) await db.from("contact_messages").update(patch).eq("id", m.id);
  }
  return json({ sent, skipped, failed, contacts });
});
