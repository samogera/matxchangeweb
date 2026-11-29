"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { normalisePhone } from "@/lib/format";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";
import OAuthButtons from "@/components/auth/OAuthButtons";

type Mode = "password" | "link" | "phone";

export default function Login() {
  const db = () => supabaseBrowser(); // created lazily so the page prerenders at build time
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<null | "email" | "sms">(null);
  const [msg, setMsg] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("link") === "expired") setMsg("That link has expired or was already used. Sign in below or ask for a new link."); }, []);
  const e164 = () => "+" + (normalisePhone(phone) ?? "");
  function pick(m: Mode) { setMode(m); setMsg(null); setSent(null); }

  async function run(fn: () => Promise<{ error: { message: string } | null }>, after: () => void) {
    setBusy(true); setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (!error) return after();
    const noAccount = (
      <>There&apos;s no MatXchange account for {email.trim() || "that email or number"} yet. You&apos;re welcome to join: <Link href={`/signup${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ""}`}>create your account</Link>, it takes a minute.</>
    );
    if (error.message === "Invalid login credentials") {
      const { data: exists } = await db().rpc("account_exists", { p_email: email.trim() });
      setMsg(exists === false ? noAccount : <>That password isn&apos;t right. Try again, <Link href="/forgot-password">reset it</Link>, or <button type="button" className="linklike" onClick={() => pick("link")}>get a sign-in link by email</button>.</>);
    } else if (/signups not allowed|user not found/i.test(error.message)) setMsg(noAccount);
    else if (/email not confirmed/i.test(error.message)) setMsg("Confirm your email first: open the link we sent when you signed up, or get a new sign-in link by email.");
    else if (/rate limit|too many/i.test(error.message)) setMsg("Too many tries. Wait a minute, then try again.");
    else setMsg(error.message);
  }

  if (sent === "email") {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a sign-in link to ${email}.`} footer={<button type="button" className="linklike" onClick={() => setSent(null)}>Use a different email</button>}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ""), type: "email" }), () => router.replace("/")); }}>
          <p style={{ margin: 0 }}>Tap the link in the email, or type the code from it here. Handy if you opened the email on another device.</p>
          <Field label="Code from the email" inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" placeholder="123456" autoFocus required />
          {msg && <div className="msg err" role="alert">{msg}</div>}
          <button className="btn" disabled={busy || code.replace(/\D/g, "").length < 6}>{busy ? "Checking…" : "Sign in with code"}</button>
          <button type="button" className="linklike" disabled={busy} onClick={() => run(() => db().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback` } }), () => setMsg(null))}>Send a new code</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Welcome back" footer={<>Don&apos;t have an account? <Link href="/signup">Create one</Link></>}>
      {mode === "password" && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.signInWithPassword({ email: email.trim(), password }), () => router.replace("/")); }}>
          <Field label="Email address" type="email" value={email} onChange={setEmail} autoComplete="email" required placeholder="you@company.co.ke" />
          <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required aside={<Link href="/forgot-password">Forgot?</Link>} />
          <button className="big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      )}
      {mode === "link" && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/auth/callback` } }), () => setSent("email")); }}>
          <Field label="Email address" type="email" value={email} onChange={setEmail} autoComplete="email" required placeholder="you@company.co.ke" />
          <button className="big" disabled={busy}>{busy ? "Sending…" : "Email me a sign-in link"}</button>
          <p className="authx-hint">No password needed. The link signs you in on this device.</p>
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

      <div className="or"><span>or</span></div>
      <div className="authx-alt">
        <OAuthButtons onError={setMsg} />
        {mode !== "phone" && (
          <button type="button" className="oauth-btn" onClick={() => pick("phone")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M10.5 18.5h3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            Sign in with phone
          </button>
        )}
        {mode !== "link" && (
          <button type="button" className="oauth-btn" onClick={() => pick("link")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M4 7.5l8 5.5 8-5.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            Email me a sign-in link
          </button>
        )}
        {mode !== "password" && (
          <button type="button" className="oauth-btn" onClick={() => pick("password")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>
            Sign in with email and password
          </button>
        )}
      </div>
      <p className="authx-legalnote">By continuing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
    </AuthShell>
  );
}
