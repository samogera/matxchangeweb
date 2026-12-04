"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Menu button for phones and small tablets: slides the side navigation in as a drawer. */
export default function NavToggle() {
  const [open, setOpen] = useState(false);
  const path = usePathname();

  useEffect(() => setOpen(false), [path]);
  // Never leave the page scroll-locked when this unmounts (e.g. leaving the app for the public site).
  useEffect(() => () => document.documentElement.classList.remove("nav-open"), []);
  useEffect(() => {
    document.documentElement.classList.toggle("nav-open", open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" className="nav-btn" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="side" onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
      </button>
      {open && <div className="nav-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
    </>
  );
}
