"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { normalisePhone } from "@/lib/format";

export default function Login() {
  // created lazily so the page can be prerendered at build time without Supabase env vars
  const db = () => supabaseBrowser();
  const router = useRouter();
  const [mode, setMode] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(fn: () => Promise<{ error: { message: string } | null }>, after?: () => void) {
    setBusy(true);
    setMsg(null);
    const { error } = await fn();
    setBusy(false);
    if (error) setMsg(error.message);
    else after?.();
  }

  const e164 = () => "+" + (normalisePhone(phone) ?? "");

  return (
    <div className="auth">
      <section className="auth-story">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="MatXchange" width={103} height={56} />
        <div>
          <h1>Every kilo, traced from the collector to the recycler.</h1>
          <ul className="trail">
            <li>Weighed on a signed scale, priced by the yard</li>
            <li>Paid to the collector on M-Pesa, with an SMS receipt</li>
            <li>Batched, sold and confirmed by the recycler</li>
            <li>Issued as an EPR credit with its full evidence trail</li>
          </ul>
        </div>
        <p>Built for recovery yards, aggregators, recyclers and producers in Kenya.</p>
      </section>

      <section className="auth-form">
        <div className="box">
          <h2>Sign in</h2>
          <p className="muted" style={{ margin: 0 }}>Welcome back to MatXchange.</p>
          <div className="tabs" role="group" aria-label="Sign-in method">
            <button type="button" aria-pressed={mode === "phone"} onClick={() => { setMode("phone"); setMsg(null); }}>Phone</button>
            <button type="button" aria-pressed={mode === "email"} onClick={() => { setMode("email"); setMsg(null); }}>Email</button>
          </div>

          {mode === "phone" ? (
            !sent ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!normalisePhone(phone)) return setMsg("Enter a Kenyan mobile number, for example 0712 345 678.");
                  go(() => db().auth.signInWithOtp({ phone: e164() }), () => setSent(true));
                }}
              >
                <label>Phone number
                  <input inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" />
                </label>
                <button className="big" disabled={busy}>{busy ? "Sending…" : "Send code"}</button>
                <p className="muted" style={{ margin: 0 }}>Collectors and yard staff sign in with the phone number registered at the yard.</p>
              </form>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  go(() => db().auth.verifyOtp({ phone: e164(), token: code.trim(), type: "sms" }), () => router.replace("/"));
                }}
              >
                <label>6-digit code sent to {phone}
                  <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
                </label>
                <button className="big" disabled={busy}>{busy ? "Checking…" : "Sign in"}</button>
                <button type="button" className="secondary" onClick={() => { setSent(false); setCode(""); }}>Use a different number</button>
              </form>
            )
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                go(() => db().auth.signInWithPassword({ email, password }), () => router.replace("/"));
              }}
            >
              <label>Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
              <button className="big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
              <p className="muted" style={{ margin: 0 }}>For admins, finance, buyers and producers. Ask your admin for an invite.</p>
            </form>
          )}
          {msg && <div className="msg err" role="alert">{msg}</div>}
        </div>
      </section>
    </div>
  );
}
