"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";

export default function SetPassword() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const strong = pw.length >= 10 && /\d/.test(pw) && /[a-zA-Z]/.test(pw);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!strong) return setMsg("Use at least 10 characters with letters and a number.");
    if (pw !== pw2) return setMsg("The two passwords don't match.");
    setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg(error.message); else router.replace("/");
  }

  return (
    <AuthShell title="Set a new password" subtitle="Choose a password you don't use anywhere else.">
      <form className="stack" onSubmit={submit}>
        <Field label="New password" type="password" value={pw} onChange={setPw} autoComplete="new-password" required autoFocus />
        <div className={`authx-meter ${pw ? (strong ? "ok" : "weak") : ""}`}>{pw ? (strong ? "Strong password" : "At least 10 characters, with letters and a number") : " "}</div>
        <Field label="Confirm password" type="password" value={pw2} onChange={setPw2} autoComplete="new-password" required />
        <button className="big" disabled={busy}>{busy ? "Saving…" : "Save and continue"}</button>
      </form>
      {msg && <div className="msg err" role="alert">{msg}</div>}
    </AuthShell>
  );
}
