// Branded MatXchange emails, sent through Resend.
const SITE = () => Deno.env.get("SITE_URL") ?? "https://matxchangeweb.vercel.app";
const FROM = () => Deno.env.get("RESEND_FROM") ?? "MatXchange <hello@matxchange.co.ke>";
const REPLY_TO = () => Deno.env.get("RESEND_REPLY_TO") ?? "hello@matxchange.co.ke";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export type EmailParts = {
  preheader: string; heading: string; intro: string; button?: { label: string; url: string };
  code?: string; after?: string; footnote?: string;
};

/** Plain, table-based layout on white: logo, heading, text, one button. Renders in Gmail, Outlook and Apple Mail. */
export function render(p: EmailParts): { html: string; text: string } {
  const site = SITE();
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const btn = p.button ? `
      <tr><td style="padding:8px 0 4px">
        <a href="${esc(p.button.url)}" style="display:inline-block;padding:12px 22px;background:#1C1A17;color:#ffffff;font:600 15px/1 ${font};text-decoration:none;border-radius:8px">${esc(p.button.label)}</a>
      </td></tr>${/^https?:/.test(p.button.url) ? `
      <tr><td style="padding:14px 0 0;font:400 13px/1.6 ${font};color:#8A8477">Or paste this link into your browser:<br><a href="${esc(p.button.url)}" style="color:#8A5A2E;word-break:break-all">${esc(p.button.url)}</a></td></tr>` : ""}` : "";
  const code = p.code ? `
      <tr><td style="padding:6px 0 8px;font:700 28px/1 'SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:6px;color:#1C1A17">${esc(p.code)}</td></tr>` : "";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(p.heading)}</title></head>
<body style="margin:0;padding:0;background:#ffffff">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(p.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:40px 20px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
    <tr><td style="padding:0 0 28px"><a href="${site}"><img src="https://matxchangeweb.vercel.app/brand/mx-logo.png" width="40" height="25" alt="MatXchange" style="display:block;border:0;height:25px;width:auto"></a></td></tr>
    <tr><td style="padding:0 0 12px;font:700 22px/1.3 ${font};color:#1C1A17">${esc(p.heading)}</td></tr>
    <tr><td style="padding:0 0 20px;font:400 15px/1.65 ${font};color:#3F3A33">${p.intro}</td></tr>
    ${code}${btn}
    ${p.after ? `<tr><td style="padding:20px 0 0;font:400 15px/1.65 ${font};color:#3F3A33">${p.after}</td></tr>` : ""}
    <tr><td style="padding:32px 0 0;border-bottom:1px solid #ECE8E1;font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td style="padding:18px 0 0;font:400 12.5px/1.6 ${font};color:#8A8477">${p.footnote ?? "If you didn't expect this email, you can ignore it."}</td></tr>
    <tr><td style="padding:10px 0 0;font:400 12px/1.6 ${font};color:#A39E95">Matxchange Ltd, Nairobi, Kenya · <a href="${site}/privacy" style="color:#A39E95">Privacy</a> · <a href="${site}/profile#notifications" style="color:#A39E95">Email settings</a></td></tr>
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
