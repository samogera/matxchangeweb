"use client";
import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/auth/callback?next=/account` });
    setBusy(false);
    if (error) setMsg(error.message); else setSent(true);
  }

  return (
    <AuthShell title={sent ? "Check your email" : "Reset your password"}
      subtitle={sent ? `If ${email} has an account, a reset link is on its way.` : "Enter your email and we'll send you a link to set a new password."}
      footer={<><Link href="/login">Back to sign in</Link></>}>
      {sent ? (
        <div className="stack">
          <p style={{ margin: 0 }}>The link works once and expires after an hour. Check your spam folder if it hasn&apos;t arrived in a few minutes.</p>
          <button type="button" className="secondary" onClick={() => setSent(false)}>Send to a different email</button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit}>
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required autoFocus />
          <button className="big" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
          <p className="authx-hint">Signed up with your phone? Just sign in with a text code instead.</p>
        </form>
      )}
      {msg && <div className="msg err" role="alert">{msg}</div>}
    </AuthShell>
  );
}
