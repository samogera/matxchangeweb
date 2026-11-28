"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import AuthShell from "@/components/auth/AuthShell";
import Field from "@/components/auth/Field";

const WHO: [string, string][] = [
  ["collector", "Collector"], ["yard", "Yard or aggregator"], ["recycler", "Recycler"],
  ["producer", "Producer or PRO"], ["regulator", "County or NEMA"], ["other", "Something else"],
];

export default function Signup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [who, setWho] = useState("yard");
  const [org, setOrg] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const strong = password.length >= 10 && /\d/.test(password) && /[a-zA-Z]/.test(password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!strong) return setMsg("Use at least 10 characters with letters and a number.");
    setBusy(true); setMsg(null);
    const { data, error } = await supabaseBrowser().auth.signUp({
      email: email.trim(), password,
      options: { data: { full_name: name.trim(), signup_as: who, organization: org.trim() || null }, emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (data.session) router.replace("/"); else setDone(true);
  }

  if (done) {
    return (
      <AuthShell title="Check your email" subtitle={`We sent a confirmation link to ${email}.`}
        footer={<>Wrong address? <button type="button" className="linklike" onClick={() => setDone(false)}>Go back</button></>}>
        <p style={{ margin: 0 }}>Open the link to confirm your account. After that, an admin connects you to your organization, or you can start reporting waste straight away.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Join the network that traces every kilo."
      footer={<>Already have an account? <Link href="/login">Sign in</Link></>}>
      <form className="stack" onSubmit={submit}>
        <Field label="Full name" value={name} onChange={setName} autoComplete="name" required />
        <Field label="Work email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" required />
        <div className={`authx-meter ${password ? (strong ? "ok" : "weak") : ""}`} aria-live="polite">
          {password ? (strong ? "Strong password" : "At least 10 characters, with letters and a number") : " "}
        </div>
        <div>
          <span className="authx-label">I am a…</span>
          <div className="choice">
            {WHO.map(([k, l]) => <button key={k} type="button" aria-pressed={who === k} onClick={() => setWho(k)}>{l}</button>)}
          </div>
        </div>
        {who !== "collector" && who !== "other" && <Field label="Organization name" value={org} onChange={setOrg} placeholder="e.g. Kariobangi Recovery Yard" />}
        <button className="big" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        <p className="authx-hint">Collectors can also just sign in with their phone number at the yard.</p>
      </form>
      {msg && <div className="msg err" role="alert">{msg}</div>}
    </AuthShell>
  );
}
