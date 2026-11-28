"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Google and company SSO. `next` is where to land after the provider sends people back. */
export default function OAuthButtons({ next = "/", onError }: { next?: string; onError: (m: string) => void }) {
  const [sso, setSso] = useState(false);
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const redirectTo = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function google() {
    setBusy("google");
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
    if (error) { setBusy(null); onError(error.message.includes("not enabled") ? "Google sign-in isn't switched on yet. Use email or phone for now." : error.message); }
  }
  async function company(e: React.FormEvent) {
    e.preventDefault();
    setBusy("sso");
    const { data, error } = await supabaseBrowser().auth.signInWithSSO({ domain: domain.trim().toLowerCase(), options: { redirectTo: redirectTo() } });
    setBusy(null);
    if (error) return onError(error.message.includes("No SSO provider") ? `No single sign-on is set up for ${domain}. Use email instead, or ask MatXchange to connect your company.` : error.message);
    if (data?.url) location.href = data.url;
  }

  return (
    <div className="oauth">
      <button type="button" className="oauth-btn" onClick={google} disabled={!!busy}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>
        {busy === "google" ? "Opening Google…" : "Continue with Google"}
      </button>
      {!sso ? (
        <button type="button" className="oauth-btn" onClick={() => setSso(true)} disabled={!!busy}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V5l8-3 8 3v16M9 21v-5h6v5M8 9h2M14 9h2M8 13h2M14 13h2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
          Continue with company SSO
        </button>
      ) : (
        <form className="oauth-sso" onSubmit={company}>
          <input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="yourcompany.co.ke" aria-label="Company email domain" autoFocus required />
          <button className="secondary" disabled={!!busy}>{busy === "sso" ? "…" : "Go"}</button>
        </form>
      )}
      <div className="or"><span>or</span></div>
    </div>
  );
}
