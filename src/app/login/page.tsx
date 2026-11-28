"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { normalisePhone } from "@/lib/format";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";
import OAuthButtons from "@/components/auth/OAuthButtons";

type Mode = "link" | "password" | "phone";

export default function Login() {
  const db = () => supabaseBrowser(); // created lazily so the page prerenders at build time
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("link");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<null | "email" | "sms">(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("link") === "expired") setMsg("That link has expired or was already used. Request a new one below."); }, []);
  const e164 = () => "+" + (normalisePhone(phone) ?? "");
  const pick = (m: Mode) => { setMode(m); setMsg(null); setSent(null); };

  async function run(fn: () => Promise<{ error: { message: string } | null }>, after: () => void) {
    setBusy(true); setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setMsg(error.message === "Invalid login credentials" ? "That email and password don't match. Try again, or use an email link."
      : /signups not allowed/i.test(error.message) ? "There's no account with that email or number yet. Create one first, it takes a minute."
      : error.message);
    else after();
  }

  if (sent === "email") {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a sign-in link to ${email}.`} footer={<button type="button" className="linklike" onClick={() => setSent(null)}>Use a different email</button>}>
        <p style={{ margin: 0 }}>Open the link on this device to sign in. It works once and expires in an hour. No password needed.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Sign in" subtitle="Welcome back to MatXchange." footer={<>New here? <Link href="/signup">Create an account</Link></>}>
      <OAuthButtons onError={setMsg} />
      <div className="tabs three" role="group" aria-label="Sign-in method">
        <button type="button" aria-pressed={mode === "link"} onClick={() => pick("link")}>Email link</button>
        <button type="button" aria-pressed={mode === "password"} onClick={() => pick("password")}>Password</button>
        <button type="button" aria-pressed={mode === "phone"} onClick={() => pick("phone")}>Phone</button>
      </div>

      {mode === "link" && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback` } }), () => setSent("email")); }}>
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required placeholder="you@company.co.ke" />
          <button className="big" disabled={busy}>{busy ? "Sending…" : "Email me a sign-in link"}</button>
          <p className="authx-hint">No password to remember. We&apos;ll email you a one-time link.</p>
        </form>
      )}
      {mode === "password" && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.signInWithPassword({ email: email.trim(), password }), () => router.replace("/")); }}>
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required placeholder="you@company.co.ke" />
          <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />
          <div className="authx-row"><span /><Link href="/forgot-password">Forgot password?</Link></div>
          <button className="big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      )}
      {mode === "phone" && (sent !== "sms" ? (
        <form className="stack" onSubmit={(e) => {
          e.preventDefault();
          if (!normalisePhone(phone)) return setMsg("Enter a Kenyan mobile number, for example 0712 345 678.");
          run(() => db().auth.signInWithOtp({ phone: e164() }), () => setSent("sms"));
        }}>
          <Field label="Phone number" type="tel" inputMode="tel" value={phone} onChange={setPhone} autoComplete="tel" placeholder="0712 345 678" required />
          <button className="big" disabled={busy}>{busy ? "Sending…" : "Text me a code"}</button>
          <p className="authx-hint">For collectors, yard staff and drivers.</p>
        </form>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.verifyOtp({ phone: e164(), token: code.trim(), type: "sms" }), () => router.replace("/")); }}>
          <Field label={`6-digit code sent to ${phone}`} inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" autoFocus required />
          <button className="big" disabled={busy}>{busy ? "Checking…" : "Verify and sign in"}</button>
          <div className="authx-row">
            <button type="button" className="linklike" onClick={() => { setSent(null); setCode(""); }}>Different number</button>
            <button type="button" className="linklike" disabled={busy} onClick={() => run(() => db().auth.signInWithOtp({ phone: e164() }), () => setMsg(null))}>Resend code</button>
          </div>
        </form>
      ))}
      {msg && <div className="msg err" role="alert">{msg}</div>}
      <p className="authx-legalnote">By continuing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
    </AuthShell>
  );
}
