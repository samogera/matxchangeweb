// Branded MatXchange emails, sent through Resend.
const SITE = () => Deno.env.get("SITE_URL") ?? "https://matxchangeweb.vercel.app";
const FROM = () => Deno.env.get("RESEND_FROM") ?? "MatXchange <hello@matxchange.co.ke>";
const REPLY_TO = () => Deno.env.get("RESEND_REPLY_TO") ?? "hello@matxchange.co.ke";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export type EmailParts = {
  preheader: string; heading: string; intro: string; button?: { label: string; url: string };
  code?: string; after?: string; footnote?: string;
};

/** Table-based layout that renders in Gmail, Outlook and Apple Mail. */
export function render(p: EmailParts): { html: string; text: string } {
  const site = SITE();
  const btn = p.button ? `
    <tr><td style="padding:8px 40px 4px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#1C1A17">
        <a href="${esc(p.button.url)}" style="display:inline-block;padding:15px 30px;font:700 15px/1 'Plus Jakarta Sans',Helvetica,Arial,sans-serif;color:#FBF9F5;text-decoration:none;border-radius:999px">${esc(p.button.label)} &rarr;</a>
      </td></tr></table>
    </td></tr>${/^https?:/.test(p.button.url) ? `
    <tr><td style="padding:14px 40px 0;font:400 12.5px/1.6 Helvetica,Arial,sans-serif;color:#8A8477">Button not working? Paste this link into your browser:<br><a href="${esc(p.button.url)}" style="color:#8A5A2E;word-break:break-all">${esc(p.button.url)}</a></td></tr>` : ""}` : "";
  const code = p.code ? `
    <tr><td style="padding:10px 40px 6px">
      <div style="display:inline-block;padding:14px 22px;border-radius:14px;background:#F7F4EE;border:1px solid #EAE4D8;font:800 28px/1 'SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:8px;color:#1C1A17">${esc(p.code)}</div>
    </td></tr>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(p.heading)}</title></head>
<body style="margin:0;padding:0;background:#F2EFE8">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(p.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2EFE8"><tr><td align="center" style="padding:32px 14px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px">
    <tr><td style="padding:0 8px 18px"><a href="${site}"><img src="${site}/brand/mx-logo.png" width="44" height="27" alt="MatXchange" style="display:block;border:0;height:27px;width:auto"></a></td></tr>
    <tr><td style="background:#FFFFFF;border-radius:24px;border:1px solid #EAE4D8;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="height:6px;background:linear-gradient(90deg,#5a2c05,#f0a556,#5F8A5A);background-color:#9a5418;font-size:0;line-height:0">&nbsp;</td></tr>
        <tr><td style="padding:36px 40px 10px;font:800 26px/1.2 'Plus Jakarta Sans',Helvetica,Arial,sans-serif;color:#1C1A17;letter-spacing:-0.5px">${esc(p.heading)}</td></tr>
        <tr><td style="padding:4px 40px 18px;font:400 15.5px/1.65 Helvetica,Arial,sans-serif;color:#4A453D">${p.intro}</td></tr>
        ${code}${btn}
        ${p.after ? `<tr><td style="padding:22px 40px 0;font:400 14.5px/1.65 Helvetica,Arial,sans-serif;color:#4A453D">${p.after}</td></tr>` : ""}
        <tr><td style="padding:28px 40px 34px;font:400 13px/1.6 Helvetica,Arial,sans-serif;color:#8A8477">${p.footnote ?? "If you didn't expect this email, you can ignore it."}</td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:22px 12px 0;font:400 12px/1.7 Helvetica,Arial,sans-serif;color:#8A8477" align="center">
      Matxchange Ltd &middot; Nairobi, Kenya<br>
      <a href="${site}/privacy" style="color:#8A8477">Privacy</a> &nbsp;&middot;&nbsp; <a href="${site}/terms" style="color:#8A8477">Terms</a> &nbsp;&middot;&nbsp; <a href="${site}/profile#notifications" style="color:#8A8477">Email settings</a>
    </td></tr>
  </table>
</td></tr></table></body></html>`;
  const strip = (s: string) => s.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
  const text = [p.heading, "", strip(p.intro), p.code ? `\nCode: ${p.code}` : "", p.button ? `\n${p.button.label}: ${p.button.url}` : "", p.after ? `\n${strip(p.after)}` : "",
    "", strip(p.footnote ?? "If you didn't expect this email, you can ignore it."), "", "Matxchange Ltd, Nairobi, Kenya"].join("\n");
  return { html, text };
}

export async function sendEmail(to: string, subject: string, parts: EmailParts, tags: Record<string, string> = {}, replyTo?: string) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) throw new Error("RESEND_API_KEY is not set");
  const { html, text } = render(parts);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM(), to: [to], reply_to: replyTo ?? REPLY_TO(), subject, html, text,
      tags: Object.entries(tags).map(([name, value]) => ({ name, value: value.replace(/[^a-zA-Z0-9_-]/g, "_") })) }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return (await res.json()) as { id: string };
}

export const siteUrl = SITE;
export { esc };
