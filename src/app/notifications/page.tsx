import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";

export const metadata = { title: "Notifications" };
type N = { id: number; category: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null; email_status: string };
const CAT: Record<string, string> = { payouts: "Payments", trips: "Trucks", reports: "Reports", account: "Account", marketplace: "Marketplace", admin: "Admin" };

async function readAll() {
  "use server";
  const db = await supabaseServer();
  await db.rpc("mark_notifications_read", { p_ids: null });
  revalidatePath("/notifications");
}

export default async function Notifications({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  await requireMe();
  const { c = "" } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("user_notifications").select("*").order("created_at", { ascending: false }).limit(200);
  if (c) q = q.eq("category", c);
  const { data } = await q;
  const list = (data ?? []) as N[];
  return (
    <>
      <PageHeader title="Notifications" description="Everything that needed your attention, newest first.">
        <form action={readAll}><button className="secondary">Mark all read</button></form>
        <Link className="btn secondary" href="/profile#notifications">Email settings</Link>
      </PageHeader>
      <nav className="chips" style={{ marginBottom: "1rem" }} aria-label="Filter">
        <a className="chip" href="/notifications" aria-current={!c ? "page" : undefined}>All</a>
        {Object.entries(CAT).map(([k, l]) => <a key={k} className="chip" href={`/notifications?c=${k}`} aria-current={c === k ? "page" : undefined}>{l}</a>)}
      </nav>
      <section className="card">
        <ul className="nlist">
          {list.map((n) => (
            <li key={n.id} className={n.read_at ? "" : "unread"}>
              <span className={`pill ${n.category === "payouts" ? "good" : n.category === "admin" ? "copper" : ""}`}>{CAT[n.category] ?? n.category}</span>
              <div>
                <div className="cell-main">{n.link ? <Link href={n.link}>{n.title}</Link> : n.title}</div>
                {n.body && <div className="cell-sub">{n.body}</div>}
              </div>
              <div className="cell-sub" style={{ textAlign: "right" }}>{when(n.created_at)}<br />{n.email_status === "sent" ? "Emailed" : ""}</div>
            </li>
          ))}
          {!list.length && <li className="empty" style={{ display: "block" }}>Nothing yet. Payments, trucks, approvals and report updates will appear here.</li>}
        </ul>
      </section>
    </>
  );
}
