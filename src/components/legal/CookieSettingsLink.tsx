"use client";
/** Re-opens the cookie preferences dialog from anywhere. */
export default function CookieSettingsLink({ className }: { className?: string }) {
  return <button type="button" className={`linklike ${className ?? ""}`} onClick={() => window.dispatchEvent(new Event("mx:cookie-settings"))}>Cookie settings</button>;
}
