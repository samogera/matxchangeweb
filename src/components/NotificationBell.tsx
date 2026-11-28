"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

type N = { id: number; category: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null };

const ago = (iso: string) => {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short" });
};
const ICON: Record<string, string> = { payouts: "M3 7h18v10H3zM3 11h18M7 15h3", trips: "M2 7h11v8H2zM13 10h4.5l3.5 3.5V15h-8", reports: "M5 3h10l4 4v14H5zM9 12h6M9 16h4",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6", marketplace: "M4 17l5-5 4 4 7-8", admin: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" };

/** Bell with unread count; new notifications arrive live. */
export default function NotificationBell({ userId }: { userId: string }) {
  const [items, setItems] = useState<N[]>([]);
  const [open, setOpen] = useState(false);
  const [pulse, setPulse] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const unread = items.filter((n) => !n.read_at).length;

  useEffect(() => {
    const db = supabaseBrowser();
    db.from("user_notifications").select("id, category, title, body, link, created_at, read_at").order("created_at", { ascending: false }).limit(12)
      .then(({ data }) => setItems((data ?? []) as N[]));
    const ch = db.channel(`bell-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_notifications", filter: `user_id=eq.${userId}` }, (p) => {
        setItems((xs) => [p.new as N, ...xs].slice(0, 12)); setPulse(true); setTimeout(() => setPulse(false), 1600);
      }).subscribe();
    return () => { db.removeChannel(ch); };
  }, [userId]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function readAll() {
    await supabaseBrowser().rpc("mark_notifications_read", { p_ids: null });
    setItems((xs) => xs.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
  }
  async function go(n: N) {
    if (!n.read_at) { supabaseBrowser().rpc("mark_notifications_read", { p_ids: [n.id] }); setItems((xs) => xs.map((x) => x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)); }
    setOpen(false);
    if (n.link) router.push(n.link);
  }

  return (
    <div className="bell" ref={box}>
      <button type="button" className={`bell-btn ${pulse ? "pulse" : ""}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <span className="bell-dot">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="bell-pop" role="dialog" aria-label="Notifications">
          <header><b>Notifications</b>{unread > 0 && <button type="button" className="linklike" onClick={readAll}>Mark all read</button>}</header>
          <ul>
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" className={n.read_at ? "" : "unread"} onClick={() => go(n)}>
                  <span className={`bell-ic ${n.category}`}><svg viewBox="0 0 24 24"><path d={ICON[n.category] ?? ICON.account} /></svg></span>
                  <span className="bell-txt"><b>{n.title}</b>{n.body && <span>{n.body}</span>}<small>{ago(n.created_at)}</small></span>
                </button>
              </li>
            ))}
            {!items.length && <li className="bell-empty">You&apos;re all caught up. Payments, trucks and approvals show up here.</li>}
          </ul>
          <footer><Link href="/notifications" onClick={() => setOpen(false)}>See all notifications</Link></footer>
        </div>
      )}
    </div>
  );
}
