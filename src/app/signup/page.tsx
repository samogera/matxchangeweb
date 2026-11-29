"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { normalisePhone } from "@/lib/format";
import { ROLE_CHOICES, ROLE_ICON } from "@/lib/roles";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";
import OAuthButtons from "@/components/auth/OAuthButtons";

type Mode = "link" | "password" | "phone";

export default function Signup() {
  const db = () => supabaseBrowser();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [who, setWho] = useState<string>("yard");
  const [mode, setMode] = useState<Mode>("link");
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  const [email, setEmail] = useState("");
  useEffect(() => { const e = new URLSearchParams(location.search).get("email"); if (e) setEmail(e); }, []);
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<null | "email" | "sms" | "confirm">(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const choice = ROLE_CHOICES.find((r) => r.key === who)!;
  const strong = password.length >= 10 && /\d/.test(password) && /[a-zA-Z]/.test(password);
  const meta = () => ({ full_name: name.trim(), signup_as: who, organization: org.trim() || null });
  const cb = () => `${location.origin}/auth/callback`;
  const e164 = () => "+" + (normalisePhone(phone) ?? "");

  async function run(fn: () => Promise<{ error: { message: string } | null }>, after: () => void) {
    setBusy(true); setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setMsg(error.message.includes("already registered") ? "There's already an account with that email. Sign in instead." : error.message);
    else after();
  }
  function details(): boolean {
    if (!name.trim()) { setMsg("Enter your name."); return false; }
    if (choice.needsOrg && !org.trim()) { setMsg(`Enter your ${choice.orgLabel?.toLowerCase() ?? "organization name"}.`); return false; }
    return true;
  }

  if (sent === "email" || sent === "confirm") {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a link to ${email}.`}
        footer={<button type="button" className="linklike" onClick={() => setSent(null)}>Use a different email</button>}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.verifyOtp({ email: email.trim(), token: code.replace(/\D/g, ""), type: sent === "email" ? "email" : "signup" }), () => router.replace("/")); }}>
          <p style={{ margin: 0 }}>Tap the link in the email to {sent === "email" ? "finish signing up" : "confirm your account"}, or type the code from it here. {choice.after}</p>
          <Field label="Code from the email" inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" placeholder="123456" autoFocus required />
          {msg && <div className="msg err" role="alert">{msg}</div>}
          <button className="btn" disabled={busy || code.replace(/\D/g, "").length < 6}>{busy ? "Checking…" : "Continue with code"}</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle={step === 0 ? "First, what best describes you?" : `Signing up as ${choice.label.toLowerCase()}.`}
      footer={<>Already have an account? <Link href="/login">Sign in</Link></>}>
      <ol className="wsteps" aria-label="Progress">
        <li aria-current={step === 0 ? "step" : undefined} className={step > 0 ? "done" : ""}>Your role</li>
        <li aria-current={step === 1 ? "step" : undefined}>Your account</li>
      </ol>

      {step === 0 ? (
        <div className="stack">
          <div className="rolegrid" role="radiogroup" aria-label="What best describes you?">
            {ROLE_CHOICES.map((r) => (
              <button key={r.key} type="button" role="radio" aria-checked={who === r.key} className="rolecard" onClick={() => setWho(r.key)}>
                <span className="rc-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ROLE_ICON[r.key]} /></svg></span><b>{r.label}</b><span>{r.blurb}</span><span className="rc-ck" aria-hidden="true" />
              </button>
            ))}
          </div>
          <button className="big" onClick={() => { setMsg(null); setStep(1); }}>Continue</button>
        </div>
      ) : (
        <div className="stack">
          <OAuthButtons next={`/welcome?as=${who}`} onError={setMsg} label="Sign up with Google" />
          <div className="or"><span>or</span></div>
          <div className="tabs three" role="group" aria-label="Sign-up method">
            <button type="button" aria-pressed={mode === "link"} onClick={() => { setMode("link"); setMsg(null); }}>Email link</button>
            <button type="button" aria-pressed={mode === "password"} onClick={() => { setMode("password"); setMsg(null); }}>Password</button>
            <button type="button" aria-pressed={mode === "phone"} onClick={() => { setMode("phone"); setMsg(null); setSent(null); }}>Phone</button>
          </div>
          <Field label="Full name" value={name} onChange={setName} autoComplete="name" required />
          {choice.needsOrg && <Field label={choice.orgLabel ?? "Organization name"} value={org} onChange={setOrg} autoComplete="organization" placeholder={choice.orgPlaceholder} required />}

          {mode === "link" && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!details()) return;
              run(() => db().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, data: meta(), emailRedirectTo: cb() } }), () => setSent("email")); }}>
              <Field label="Work email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
              <button className="big" disabled={busy}>{busy ? "Sending…" : "Email me a sign-up link"}</button>
            </form>
          )}
          {mode === "password" && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!details()) return;
              if (!strong) return setMsg("Use at least 10 characters with letters and a number.");
              run(() => db().auth.signUp({ email: email.trim(), password, options: { data: meta(), emailRedirectTo: cb() } }).then((r) => {
                if (!r.error && r.data.session) router.replace("/"); return r; }), () => setSent("confirm")); }}>
              <Field label="Work email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
              <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" required />
              <div className={`authx-meter ${password ? (strong ? "ok" : "weak") : ""}`} aria-live="polite">
                {password ? (strong ? "Strong password" : "At least 10 characters, with letters and a number") : " "}
              </div>
              <button className="big" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
            </form>
          )}
          {mode === "phone" && (sent !== "sms" ? (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!details()) return;
              if (!normalisePhone(phone)) return setMsg("Enter a Kenyan mobile number, for example 0712 345 678.");
              run(() => db().auth.signInWithOtp({ phone: e164(), options: { data: meta() } }), () => setSent("sms")); }}>
              <Field label="Phone number" type="tel" inputMode="tel" value={phone} onChange={setPhone} autoComplete="tel" placeholder="0712 345 678" required />
              <button className="big" disabled={busy}>{busy ? "Sending…" : "Text me a code"}</button>
            </form>
          ) : (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => db().auth.verifyOtp({ phone: e164(), token: code.trim(), type: "sms" }), () => router.replace("/")); }}>
              <Field label={`6-digit code sent to ${phone}`} inputMode="numeric" value={code} onChange={setCode} autoComplete="one-time-code" autoFocus required />
              <button className="big" disabled={busy}>{busy ? "Checking…" : "Verify and continue"}</button>
              <button type="button" className="linklike" onClick={() => setSent(null)}>Different number</button>
            </form>
          ))}
          <button type="button" className="linklike" onClick={() => { setStep(0); setMsg(null); }}>Change role</button>
          {!["collector"].includes(who) && <p className="authx-hint">{choice.after}</p>}
        </div>
      )}
      {msg && <div className="msg err" role="alert">{msg}</div>}
      <p className="authx-legalnote">By continuing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
    </AuthShell>
  );
}
