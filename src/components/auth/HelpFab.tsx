"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ROLE_CHOICES, ROLE_GUIDE, ROLE_ICON } from "@/lib/roles";

/** "?" in the bottom-right corner: a short guide to choosing a role, with a link to the full help page. */
export default function HelpFab() {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem("mx_help_hint") === "1"; } catch {}
    if (seen) return;
    const t = setTimeout(() => setHint(true), 1800);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);
  const dismiss = () => { setHint(false); try { sessionStorage.setItem("mx_help_hint", "1"); } catch {} };

  return (
    <>
      {hint && !open && (
        <div className="help-hint" role="status">
          <span>Not sure which role fits you? We can help.</span>
          <button type="button" className="help-hint-x" onClick={dismiss} aria-label="Dismiss">×</button>
        </div>
      )}
      <button type="button" className={`help-fab ${open ? "on" : ""}`} onClick={() => { setOpen(!open); dismiss(); }} aria-expanded={open} aria-label={open ? "Close help" : "Help choosing a role"}>
        {open ? "×" : "?"}
      </button>
      {open && (
        <div className="help-panel" role="dialog" aria-label="Help: choosing a role">
          <header>
            <b>Which role is right for me?</b>
            <span>Tap a role to see what you get and what we need.</span>
          </header>
          <ul>
            {ROLE_CHOICES.map((r) => {
              const g = ROLE_GUIDE[r.key];
              const on = role === r.key;
              return (
                <li key={r.key} className={on ? "on" : ""}>
                  <button type="button" onClick={() => setRole(on ? null : r.key)} aria-expanded={on}>
                    <span className="rc-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ROLE_ICON[r.key]} /></svg></span>
                    <span className="help-t"><b>{r.label}</b><small>{g.who}</small></span>
                    <span className="help-chev" aria-hidden="true">›</span>
                  </button>
                  {on && (
                    <div className="help-body">
                      <ul>{g.get.map((x) => <li key={x}>{x}</li>)}</ul>
                      <p><b>You&apos;ll need:</b> {g.need}</p>
                      <p><b>Approval:</b> {g.approval}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <footer>
            <Link href="/help/roles">Read the full guide</Link>
            <a href="mailto:hello@matxchange.co.ke?subject=Help%20choosing%20a%20role">Ask us</a>
          </footer>
        </div>
      )}
    </>
  );
}
