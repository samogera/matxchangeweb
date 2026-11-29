// Supabase Auth "Send Email" hook: every sign-up, sign-in link, password reset, invite and
// email change goes out as a branded MatXchange email through Resend.
// Enable in Dashboard → Authentication → Hooks → Send Email (HTTPS), pointing at this function,
// and store the hook secret as SEND_EMAIL_HOOK_SECRET.
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";
import { esc, sendEmail, type EmailParts } from "../_shared/email.ts";

type Payload = {
  user: { email: string; new_email?: string; user_metadata?: { full_name?: string; name?: string; organization?: string } };
  email_data: { token: string; token_hash: string; redirect_to: string; email_action_type: string; site_url: string; token_new?: string; token_hash_new?: string };
};

const verifyUrl = (hash: string, type: string, redirect: string) =>
  `${Deno.env.get("SUPABASE_URL")}/auth/v1/verify?token=${encodeURIComponent(hash)}&type=${encodeURIComponent(type)}&redirect_to=${encodeURIComponent(redirect)}`;

function build(type: string, d: Payload["email_data"], u: Payload["user"], hash: string, token: string): [string, EmailParts] {
  const name = (u.user_metadata?.full_name ?? u.user_metadata?.name ?? "").split(" ")[0];
  const hi = name ? `Hi ${esc(name)}, ` : "";
  const redirect = d.redirect_to || d.site_url;
  const url = verifyUrl(hash, type, redirect);
  switch (type) {
    case "signup":
      return ["Confirm your email for MatXchange", {
        preheader: `Confirm with one tap, or use code ${token}.`, heading: "Welcome to MatXchange",
        intro: `${hi}thanks for joining the network that traces every kilo. Confirm your email to finish setting up your account, or enter this code on the sign-up page:`,
        code: token, button: { label: "Confirm my email", url },
        after: u.user_metadata?.organization ? `Once you're in, we'll check <b>${esc(u.user_metadata.organization)}</b> and switch on your dashboard, usually within one working day.` : undefined,
        footnote: "This link expires in 24 hours. If you didn't sign up, ignore this email and no account will be created.",
      }];
    case "magiclink":
      return ["Your MatXchange sign-in code", {
        preheader: `Your code is ${token}.`, heading: "Sign in to MatXchange",
        intro: `${hi}tap the button to sign in, or enter this code on the sign-in page:`,
        code: token, button: { label: "Sign in", url },
        footnote: "The link and code work once and expire in 1 hour. If you didn't ask to sign in, you can ignore this email; your account is safe.",
      }];
    case "recovery":
      return ["Reset your MatXchange password", {
        preheader: "Choose a new password in a minute.", heading: "Reset your password",
        intro: `${hi}we got a request to reset the password for your MatXchange account. Tap below to choose a new one.`,
        button: { label: "Choose a new password", url },
        footnote: "This link expires in 1 hour. If you didn't ask for a reset, ignore this email and your password stays the same.",
      }];
    case "invite":
      return ["You're invited to MatXchange", {
        preheader: "Your team added you to MatXchange.", heading: "You're invited",
        intro: `${hi}your team has added you to MatXchange, where yards, recyclers and producers trace every kilo and pay collectors on M-Pesa.`,
        button: { label: "Accept and set a password", url },
        footnote: "This invitation expires in 24 hours. If you weren't expecting it, you can ignore this email.",
      }];
    case "email_change":
      return ["Confirm your new email address", {
        preheader: "Confirm the change to your sign-in email.", heading: "Confirm your new email",
        intro: `${hi}confirm that you want to use this address to sign in to MatXchange.`,
        button: { label: "Confirm email change", url },
        footnote: "If you didn't ask to change your email, contact us right away at hello@matxchange.co.ke.",
      }];
    case "reauthentication":
      return ["Your MatXchange security code", {
        preheader: `Your code is ${token}.`, heading: "Confirm it's you",
        intro: `${hi}enter this code to confirm a sensitive change to your account:`, code: token,
        footnote: "The code expires in 10 minutes. If you didn't ask for it, change your password.",
      }];
    default:
      return ["Your MatXchange link", { preheader: "Open MatXchange.", heading: "Continue to MatXchange", intro: hi || "Tap below to continue.", button: { label: "Continue", url } }];
  }
}

Deno.serve(async (req) => {
  const raw = await req.text();
  const secret = (Deno.env.get("SEND_EMAIL_HOOK_SECRET") ?? "").replace("v1,whsec_", "");
  let p: Payload;
  try {
    p = new Webhook(secret).verify(raw, Object.fromEntries(req.headers)) as Payload;
  } catch {
    return new Response(JSON.stringify({ error: { http_code: 401, message: "invalid signature" } }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  const { user, email_data: d } = p;
  try {
    if (d.email_action_type === "email_change" && d.token_hash_new) {
      // secure email change: one email to the current address, one to the new address
      const [s1, e1] = build("email_change", d, user, d.token_hash_new, d.token_new ?? d.token);
      await sendEmail(user.email, s1, e1, { type: "email_change" });
      if (user.new_email) { const [s2, e2] = build("email_change", d, user, d.token_hash, d.token); await sendEmail(user.new_email, s2, e2, { type: "email_change" }); }
    } else {
      const to = d.email_action_type === "email_change" ? (user.new_email ?? user.email) : user.email;
      const [subject, parts] = build(d.email_action_type, d, user, d.token_hash, d.token);
      await sendEmail(to, subject, parts, { type: d.email_action_type });
    }
  } catch (e) {
    return new Response(JSON.stringify({ error: { http_code: 500, message: String(e) } }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
  return new Response("{}", { headers: { "Content-Type": "application/json" } });
});
