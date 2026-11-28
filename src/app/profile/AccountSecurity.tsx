"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import Field from "@/components/auth/Field";

export default function AccountSecurity({ email }: { email: string | null }) {
  const [newEmail, setNewEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const strong = pw.length >= 10 && /\d/.test(pw) && /[a-zA-Z]/.test(pw);

  async function changeEmail(e: React.FormEvent) {
    e.preventDefault(); setBusy("email"); setMsg(null);
    const { error } = await supabaseBrowser().auth.updateUser({ email: newEmail.trim() }, { emailRedirectTo: `${location.origin}/auth/callback?next=/profile` });
    setBusy(null);
    setMsg(error ? { err: error.message } : { ok: `Check ${newEmail} (and your current inbox) to confirm the change.` });
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    if (!strong) return setMsg({ err: "Use at least 10 characters with letters and a number." });
    setBusy("pw"); setMsg(null);
    const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
    setBusy(null); setPw("");
    setMsg(error ? { err: error.message.includes("reauthentication") ? "For your security, sign in again and then change your password." : error.message } : { ok: "Password updated." });
  }

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>Sign-in and security</h2>
      <form className="stack" onSubmit={changeEmail}>
        <Field label={`Email${email ? ` (now ${email})` : ""}`} type="email" value={newEmail} onChange={setNewEmail} placeholder="New email address" autoComplete="email" required />
        <button className="secondary" disabled={busy === "email"}>{busy === "email" ? "Sending…" : "Change email"}</button>
      </form>
      <form className="stack" onSubmit={changePw} style={{ marginTop: "1.25rem" }}>
        <Field label="New password" type="password" value={pw} onChange={setPw} autoComplete="new-password" required />
        <div className={`authx-meter ${pw ? (strong ? "ok" : "weak") : ""}`}>{pw ? (strong ? "Strong password" : "At least 10 characters, with letters and a number") : "Optional: you can always sign in with an email link instead."}</div>
        <button className="secondary" disabled={busy === "pw"}>{busy === "pw" ? "Saving…" : "Set password"}</button>
      </form>
      {msg?.ok && <div className="msg ok" role="status">{msg.ok}</div>}
      {msg?.err && <div className="msg err" role="alert">{msg.err}</div>}
    </section>
  );
}
