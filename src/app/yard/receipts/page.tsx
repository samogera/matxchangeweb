import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg } from "@/lib/format";

export const metadata = { title: "Receipts" };

type Row = { id: string; receipt_no: string; posted_at: string; total_kg: number; total_cents: number; status: string;
  collectors: { full_name: string; phone: string } | null; payouts: { status: string; mpesa_receipt: string | null } | { status: string; mpesa_receipt: string | null }[] | null;
  collection_lines: { materials: { name: string } | null }[] };
const PAY: Record<string, [string, string]> = { paid: ["Paid", "ok"], queued: ["Sending", "wait"], sending: ["Sending", "wait"], pending_approval: ["Needs approval", "wait"], failed: ["Failed", "bad"], cancelled: ["Cancelled", "off"] };
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export default async function Receipts({ searchParams }: { searchParams: Promise<{ q?: string; s?: string }> }) {
  const me = await requirePortal("/yard");
  const { q, s } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("collections")
    .select("id, receipt_no, posted_at, total_kg, total_cents, status, collectors(full_name, phone), payouts(status, mpesa_receipt), collection_lines(materials(name))")
    .eq("org_id", me.org_id!).order("posted_at", { ascending: false }).limit(300);
  const all = ((data ?? []) as unknown as Row[]).map((r) => ({ ...r, po: Array.isArray(r.payouts) ? r.payouts[0] : r.payouts }));
  const rows = all.filter((r) => (!q || `${r.receipt_no} ${r.collectors?.full_name} ${r.collectors?.phone}`.toLowerCase().includes(q.toLowerCase()))
    && (!s || (s === "reversed" ? r.status === "reversed" : r.po?.status === s)));
  const today = all.filter((r) => new Date(r.posted_at).toDateString() === new Date().toDateString() && r.status !== "reversed");
  const by = (k: string) => all.filter((r) => r.po?.status === k).length;
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short" });
  let lastDay = "";

  return (
    <>
      <header className="page-head">
        <div className="titles"><h1>Receipts</h1><p>Every weigh-in. Open one to print it, download it or send it to the collector.</p></div>
        <Link className="btn" href="/yard">New weigh-in</Link>
      </header>
      <div className="rc-kpis">
        <div><span>Today</span><b>{today.length}</b><small>{kg(today.reduce((a, r) => a + Number(r.total_kg), 0))}</small></div>
        <div><span>Paid out today</span><b>{kes(today.reduce((a, r) => a + Number(r.total_cents), 0))}</b><small>to {new Set(today.map((r) => r.collectors?.phone)).size} collectors</small></div>
        <div><span>Waiting</span><b>{by("pending_approval") + by("queued")}</b><small>{by("pending_approval")} need approval</small></div>
        <div><span>Failed payments</span><b>{by("failed")}</b><small>retry from Payouts</small></div>
      </div>
      <div className="rc-bar">
        <nav className="seg" aria-label="Filter" style={{ margin: 0 }}>
          {[["", "All"], ["paid", "Paid"], ["pending_approval", "Needs approval"], ["failed", "Failed"], ["reversed", "Reversed"]].map(([k, l]) => (
            <Link key={k} href={`/yard/receipts${k || q ? `?${new URLSearchParams({ ...(k ? { s: k } : {}), ...(q ? { q } : {}) })}` : ""}`} aria-current={(s ?? "") === k ? "page" : undefined}>{l}</Link>
          ))}
        </nav>
        <form className="rc-search">{s && <input type="hidden" name="s" value={s} />}<input name="q" defaultValue={q} placeholder="Receipt, name or phone" aria-label="Search receipts" /></form>
      </div>
      <div className="card rc-list">
        {rows.map((r) => {
          const d = day(r.posted_at);
          const head = d !== lastDay ? (lastDay = d) : null;
          const mats = [...new Set(r.collection_lines.map((l) => l.materials?.name).filter(Boolean))];
          const p = r.status === "reversed" ? ["Reversed", "off"] : PAY[r.po?.status ?? ""] ?? ["Recorded", "off"];
          return (
            <div key={r.id}>
              {head && <div className="rc-day">{head}</div>}
              <Link href={`/yard/receipts/${r.id}`} className="rc-row">
                <span className="rc-av" aria-hidden="true">{initials(r.collectors?.full_name ?? "?")}</span>
                <span className="rc-who"><b>{r.collectors?.full_name ?? "Collector"}</b><span>{r.receipt_no} · {new Date(r.posted_at).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit" })} · {mats.slice(0, 2).join(", ")}{mats.length > 2 ? ` +${mats.length - 2}` : ""}</span></span>
                <span className="rc-kg">{kg(r.total_kg)}</span>
                <span className={`rc-st ${p[1]}`}>{p[0]}{r.po?.mpesa_receipt && <small>{r.po.mpesa_receipt}</small>}</span>
                <b className={`rc-amt${r.status === "reversed" ? " off" : ""}`}>{kes(r.total_cents)}</b>
                <svg className="rc-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            </div>
          );
        })}
        {!rows.length && <p className="empty">No receipts match.</p>}
      </div>
    </>
  );
}
