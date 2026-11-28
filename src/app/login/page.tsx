"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { normalisePhone } from "@/lib/format";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";

export default function Login() {
  const db = () => supabaseBrowser(); // created lazily so the page prerenders at build time
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const e164 = () => "+" + (normalisePhone(phone) ?? "");

  async function run(fn: () => Promise<{ error: { message: string } | null }>, after: () => void) {
    setBusy(true); setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setMsg(error.message === "Invalid login credentials" ? "That email and password don't match. Try again or reset your password." : error.message);
    else after();
  }

  return (
    <AuthShell title="Sign in" subtitle="Welcome back to MatXchange."
      footer={<>New here? <Link href="/signup">Create an account</Link></>}>
      <div className="tabs" role="group" aria-label="Sign-in method">
        <button type="button" aria-pressed={mode === "email"} onClick={() => { setMode("email"); setMsg(null); }}>Email</button>
        <button type="button" aria-pressed={mode === "phone"} onClick={() => { setMode("phone"); setMsg(null); }}>Phone</button>
      </div>

      {mode === "email" ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.signInWithPassword({ email: email.trim(), password }), () => router.replace("/")); }}>
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required placeholder="you@company.co.ke" />
          <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />
          <div className="authx-row"><span /><Link href="/forgot-password">Forgot password?</Link></div>
          <button className="big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      ) : !sent ? (
        <form className="stack" onSubmit={(e) => {
          e.preventDefault();
          if (!normalisePhone(phone)) return setMsg("Enter a Kenyan mobile number, for example 0712 345 678.");
          run(() => db().auth.signInWithOtp({ phone: e164() }), () => setSent(true));
        }}>
          <Field label="Phone number" type="tel" inputMode="tel" value={phone} onChange={setPhone} autoComplete="tel" placeholder="0712 345 678" required />
          <button className="big" disabled={busy}>{busy ? "Sending…" : "Send me a code"}</button>
          <p className="authx-hint">For collectors, yard staff and drivers. We&apos;ll text you a 6-digit code.</p>
        </form>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.verifyOtp({ phone: e164(), token: code.trim(), type: "sms" }), () => router.replace("/")); }}>
          <Field label={`Code sent to ${phone}`} inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" autoFocus required />
          <button className="big" disabled={busy}>{busy ? "Checking…" : "Verify and sign in"}</button>
          <div className="authx-row">
            <button type="button" className="linklike" onClick={() => { setSent(false); setCode(""); }}>Use a different number</button>
            <button type="button" className="linklike" disabled={busy} onClick={() => run(() => db().auth.signInWithOtp({ phone: e164() }), () => setMsg(null))}>Resend code</button>
          </div>
        </form>
      )}
      {msg && <div className="msg err" role="alert">{msg}</div>}
    </AuthShell>
  );
}
