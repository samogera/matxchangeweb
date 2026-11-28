"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export type Consent = { necessary: true; preferences: boolean; analytics: boolean; v: 1; at: string };
const NAME = "mx_consent";

export function readConsent(): Consent | null {
  try {
    const raw = document.cookie.split("; ").find((c) => c.startsWith(NAME + "="))?.split("=")[1];
    return raw ? (JSON.parse(decodeURIComponent(raw)) as Consent) : null;
  } catch { return null; }
}
function write(c: Omit<Consent, "necessary" | "v" | "at">) {
  const value: Consent = { necessary: true, v: 1, at: new Date().toISOString(), ...c };
  document.cookie = `${NAME}=${encodeURIComponent(JSON.stringify(value))}; Max-Age=${60 * 60 * 24 * 180}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  if (!c.preferences) { try { localStorage.removeItem("mx_theme"); } catch {} }
  window.dispatchEvent(new CustomEvent("mx:consent", { detail: value }));
}

/** Cookie banner plus a settings dialog. Necessary cookies (sign-in) are always on. */
export default function CookieConsent() {
  const [banner, setBanner] = useState(false);
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const c = readConsent();
    if (!c) setBanner(true); else { setPrefs(c.preferences); setAnalytics(c.analytics); }
    const show = () => { const c2 = readConsent(); if (c2) { setPrefs(c2.preferences); setAnalytics(c2.analytics); } setOpen(true); };
    window.addEventListener("mx:cookie-settings", show);
    return () => window.removeEventListener("mx:cookie-settings", show);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const done = (p: boolean, a: boolean) => { write({ preferences: p, analytics: a }); setBanner(false); setOpen(false); };

  return (
    <>
      {banner && !open && (
        <div className="ck-banner" role="region" aria-label="Cookie notice">
          <p><b>We use cookies.</b> Some keep you signed in and are always on. With your OK we also remember your settings and measure how the site is used, so we can improve it. <Link href="/cookies">Cookie policy</Link></p>
          <div className="ck-actions">
            <button type="button" className="secondary" onClick={() => setOpen(true)}>Settings</button>
            <button type="button" className="secondary" onClick={() => done(false, false)}>Necessary only</button>
            <button type="button" onClick={() => done(true, true)}>Accept all</button>
          </div>
        </div>
      )}
      {open && (
        <div className="ck-overlay" onClick={() => setOpen(false)}>
          <div className="ck-dialog" role="dialog" aria-modal="true" aria-labelledby="ck-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="ck-title">Cookie settings</h2>
            <p className="muted">Choose which cookies MatXchange may use on this device. You can change this any time from the footer.</p>
            <div className="ck-row">
              <div><b>Necessary</b><span>Sign-in, security and load balancing. The site can&apos;t work without these.</span></div>
              <span className="pill good">Always on</span>
            </div>
            <label className="ck-row">
              <div><b>Preferences</b><span>Remember choices such as light or dark theme.</span></div>
              <input type="checkbox" role="switch" className="ck-switch" checked={prefs} onChange={(e) => setPrefs(e.target.checked)} />
            </label>
            <label className="ck-row">
              <div><b>Analytics</b><span>Anonymous page-view counts that help us fix slow or confusing pages. No advertising.</span></div>
              <input type="checkbox" role="switch" className="ck-switch" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            </label>
            <div className="ck-actions">
              <button type="button" className="secondary" onClick={() => done(false, false)}>Necessary only</button>
              <button type="button" className="secondary" onClick={() => done(prefs, analytics)}>Save choices</button>
              <button type="button" onClick={() => done(true, true)}>Accept all</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
