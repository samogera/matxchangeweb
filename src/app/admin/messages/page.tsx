import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import ActionForm from "@/components/ActionForm";
import { type ActionState } from "@/lib/actions";
import { revalidatePath } from "next/cache";

export const metadata = { title: "Inbox" };
type M = { id: number; name: string; email: string | null; company: string | null; role: string; message: string; status: string; created_at: string; topic: string | null; phone: string | null; acked_at: string | null };

async function mark(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("contact_messages").update({ status: String(f.get("status")) }).eq("id", Number(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/admin/messages");
  return { ok: "Updated" };
}

export default async function Inbox({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  await requirePortal("/admin");
  const { s = "new" } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(300);
  const all = (data ?? []) as M[];
  const list = s === "all" ? all : all.filter((m) => m.status === s);
  return (
    <>
      <PageHeader title="Inbox" description="Messages from the contact form on the website." />
      <div className="grid">
        <Kpi lead label="New" value={all.filter((m) => m.status === "new").length} />
        <Kpi label="Replied" value={all.filter((m) => m.status === "replied").length} />
        <Kpi label="This week" value={all.filter((m) => Date.parse(m.created_at) > Date.now() - 7 * 864e5).length} />
      </div>
      <nav className="chips" style={{ margin: "1rem 0" }} aria-label="Filter">
        {[["new", "New"], ["replied", "Replied"], ["closed", "Closed"], ["all", "All"]].map(([k, l]) =>
          <a key={k} href={`/admin/messages?s=${k}`} aria-current={s === k ? "page" : undefined} className="chip">{l}</a>)}
      </nav>
      <div className="stack">
        {list.map((m) => (
          <article key={m.id} className="card msgcard">
            <header className="row-between">
              <div>{m.topic && <div className="cell-sub" style={{ fontWeight: 700, color: "var(--copper)" }}>{m.topic}</div>}<div className="cell-main">{m.name} <span className="pill">{m.role}</span></div>
                <div className="cell-sub">{m.company ? `${m.company} · ` : ""}{m.email ? <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to MatXchange")}`}>{m.email}</a> : "No email"}{m.phone ? <> · <a href={`tel:${m.phone.replace(/\s/g, "")}`}>{m.phone}</a></> : null} · {when(m.created_at)}{m.acked_at ? " · thank-you sent" : ""}</div></div>
              <ActionForm action={mark} submit="Update" variant="secondary">
                <input type="hidden" name="id" value={m.id} />
                <select name="status" defaultValue={m.status} aria-label="Status"><option value="new">New</option><option value="replied">Replied</option><option value="closed">Closed</option></select>
              </ActionForm>
            </header>
            <p style={{ whiteSpace: "pre-wrap", margin: ".75rem 0 0" }}>{m.message}</p>
          </article>
        ))}
        {!list.length && <div className="card empty">Nothing here. Messages sent from the website land in this inbox.</div>}
      </div>
    </>
  );
}
