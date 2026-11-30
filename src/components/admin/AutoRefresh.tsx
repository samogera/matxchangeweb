"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Re-runs the page's server checks every `every` seconds, with a manual "Check now" button. */
export default function AutoRefresh({ every = 60, at }: { every?: number; at: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [left, setLeft] = useState(every);
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { start(() => router.refresh()); return every; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [every, router]);
  return (
    <div className="hl-refresh" aria-live="polite">
      <span>{pending ? "Checking…" : `Checked ${new Date(at).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })} · next in ${left}s`}</span>
      <button type="button" className="btn secondary" disabled={pending} onClick={() => { setLeft(every); start(() => router.refresh()); }}>Check now</button>
    </div>
  );
}
