"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/** "Continue with Google". `next` is where to land after Google sends people back. */
export default function OAuthButtons({ next = "/", onError, label = "Continue with Google" }: { next?: string; onError: (m: string) => void; label?: string }) {
  const [busy, setBusy] = useState(false);
  async function google() {
    setBusy(true);
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) { setBusy(false); onError(error.message.includes("not enabled") ? "Google sign-in isn't switched on yet. Use email or phone for now." : error.message); }
  }
  return (
    <button type="button" className="oauth-btn" onClick={google} disabled={busy}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z"/></svg>
      {busy ? "Opening Google…" : label}
    </button>
  );
}
