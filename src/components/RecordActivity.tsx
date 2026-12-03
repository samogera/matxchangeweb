import { supabaseServer } from "@/lib/supabase/server";
import { changes, sentence } from "@/app/audit/activity";

// The history of one record, newest first, like the activity panel under a Frappe document.
// Only people who can read the audit log (admins and auditors) see anything here.
export default async function RecordActivity({ id }: { id: string }) {
  const db = await supabaseServer();
  const { data: rows } = await db.from("audit_log").select("id, table_name, action, actor, at, old_row, new_row").eq("row_id", id).order("id", { ascending: false }).limit(30);
  if (!rows?.length) return null;
  const ids = [...new Set(rows.map((r) => r.actor).filter(Boolean))] as string[];
  const { data: ppl } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = new Map<string, string>((ppl ?? []).map((p: { id: string; full_name: string | null }) => [p.id, p.full_name ?? "A team member"] as [string, string]));
  const at = (iso: string) => new Date(iso).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
  return (
    <section className="card no-print" style={{ marginTop: "1rem" }}>
      <div className="card-head"><h2>Activity</h2></div>
      <ol className="act-list" style={{ border: 0 }}>
        {rows.map((e) => {
          const who = e.actor ? names.get(e.actor) ?? "A team member" : "System";
          const s = sentence(e.table_name, e.action, e.old_row, e.new_row);
          const diff = e.action === "UPDATE" ? changes(e.old_row, e.new_row) : [];
          return (
            <li key={e.id} className={`act ${String(e.action).toLowerCase()}`} style={{ paddingInline: 0 }}>
              <span className={`act-av${e.actor ? "" : " sys"}`} aria-hidden="true">{e.actor ? who.split(/\s+/).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase() : "⚙"}</span>
              <div className="act-body">
                <p className="act-line"><b>{who}</b> {s.verb} this {s.doc} {s.tail}<time dateTime={e.at}>{at(e.at)}</time></p>
                {diff.length > 0 && (
                  <ul className="act-diff">{diff.slice(0, 8).map((c, i) => <li key={i}><span>{c.field}</span><s>{c.from}</s><i aria-label="changed to">→</i><b>{c.to}</b></li>)}</ul>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
