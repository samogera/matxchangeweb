import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kg, when } from "@/lib/format";
import Status from "@/components/Status";
import { DOCS, changes, details, ref, sentence } from "./activity";

// Read-only: trace a batch back to every receipt, and browse the append-only audit log.
export default async function Audit({ searchParams }: { searchParams: Promise<{ batch?: string; table?: string; action?: string; who?: string; since?: string; before?: string }> }) {
  const me = await requirePortal("/audit");
  const { batch, table, action, who, since, before } = await searchParams;
  const db = await supabaseServer();

  const PAGE = 60;
  let log = db.from("audit_log").select("id, table_name, row_id, action, actor, at, new_row, old_row").order("id", { ascending: false }).limit(PAGE + 1);
  if (me.role !== "super_admin") log = log.eq("org_id", me.org_id!);
  if (table) log = log.eq("table_name", table);
  if (action) log = log.eq("action", action);
  if (who === "system") log = log.is("actor", null); else if (who) log = log.eq("actor", who);
  if (since) log = log.gte("at", since);
  if (before) log = log.lt("id", Number(before));
  const { data: rows } = await log;
  const more = (rows ?? []).length > PAGE;
  const entries = (rows ?? []).slice(0, PAGE);

  // Names for everyone who appears, plus the people list for the filter.
  let people = db.from("profiles").select("id, full_name, avatar_url").order("full_name").limit(300);
  if (me.role !== "super_admin") people = people.eq("org_id", me.org_id!);
  const { data: ppl } = await people;
  type Person = { id: string; full_name: string | null; avatar_url: string | null };
  const names = new Map<string, Person>(((ppl ?? []) as Person[]).map((p) => [p.id, p] as [string, Person]));
  const missing = [...new Set(entries.map((e) => e.actor).filter((a): a is string => !!a && !names.has(a)))];
  if (missing.length) {
    const { data: extra } = await db.from("profiles").select("id, full_name, avatar_url").in("id", missing);
    ((extra ?? []) as Person[]).forEach((p) => names.set(p.id, p));
  }
  const groups = new Map<string, typeof entries>();
  for (const e of entries) {
    const k = dayKey(e.at);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ table, action, who, since, batch, ...extra }).forEach(([k, v]) => v && p.set(k, v));
    return `/audit?${p}`;
  };

  let trace = null;
  if (batch) {
    const { data: b } = await db.from("batches")
      .select("id, code, status, weight_kg, verified_kg, verified_at, evidence_hash, materials(name)")
      .eq("code", batch.trim()).maybeSingle();
    if (b) {
      const { data: lines } = await db.from("collection_lines")
        .select("weight_kg, manual, amount_cents, collections(receipt_no, posted_at, status, collectors(full_name))")
        .eq("batch_id", b.id);
      trace = { b, lines: lines ?? [] };
    }
  }

  return (
    <>
      <h1>Activity</h1>
      <p className="muted act-intro">Who did what, and when. Nothing here can be changed or deleted.</p>
      <form className="act-filters">
        <select name="table" defaultValue={table ?? ""} aria-label="Record type">
          <option value="">Everything</option>
          {Object.entries(DOCS).map(([t, d]) => <option key={t} value={t}>{d.one[0].toUpperCase() + d.one.slice(1)}s</option>)}
        </select>
        <select name="action" defaultValue={action ?? ""} aria-label="Kind of change">
          <option value="">Any change</option><option value="INSERT">Created</option><option value="UPDATE">Updated</option><option value="DELETE">Deleted</option>
        </select>
        <select name="who" defaultValue={who ?? ""} aria-label="Person">
          <option value="">Anyone</option><option value="system">System (automatic)</option>
          {(ppl ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name ?? "Unnamed"}</option>)}
        </select>
        <input type="date" name="since" defaultValue={since ?? ""} aria-label="From date" />
        {batch && <input type="hidden" name="batch" value={batch} />}
        <button className="secondary">Show</button>
        {(table || action || who || since) && <a className="act-clear" href="/audit">Clear</a>}
      </form>

      {!entries.length && <div className="card empty">No activity matches these filters.</div>}
      {[...groups.entries()].map(([d, list]) => (
        <section key={d} className="act-day">
          <h3>{d}</h3>
          <ol className="act-list">
            {list.map((e) => {
              const p = e.actor ? names.get(e.actor) : null;
              const who = e.actor ? p?.full_name ?? "A team member" : "System";
              const s = sentence(e.table_name, e.action, e.old_row, e.new_row);
              const r = ref(e.table_name, e.new_row ?? e.old_row);
              const href = e.action !== "DELETE" && e.row_id ? DOCS[e.table_name]?.href?.(e.row_id) : undefined;
              const diff: { field: string; from?: string; to: string }[] = e.action === "UPDATE" ? changes(e.old_row, e.new_row) : details(e.new_row ?? e.old_row);
              return (
                <li key={e.id} className={`act ${e.action.toLowerCase()}`}>
                  <span className={`act-av${e.actor ? "" : " sys"}`} aria-hidden="true">
                    {p?.avatar_url ? <img src={p.avatar_url} alt="" /> : e.actor ? initials(who) : "⚙"}
                  </span>
                  <div className="act-body">
                    <p className="act-line">
                      <b>{who}</b> {s.verb} {s.doc}{" "}
                      {r && (href ? <a href={href}>{r}</a> : <b>{r}</b>)} {s.tail}
                      <time dateTime={e.at} title={new Date(e.at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}>{clock(e.at)}</time>
                    </p>
                    {diff.length > 0 && (
                      <details>
                        <summary>{e.action === "UPDATE" ? `${diff.length} ${diff.length === 1 ? "change" : "changes"}` : "Details"}</summary>
                        <ul className="act-diff">
                          {diff.map((c, i) => (
                            <li key={i}><span>{c.field}</span>{c.from != null && <><s>{c.from}</s><i aria-label="changed to">→</i></>}<b>{c.to}</b></li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      <div className="act-more">
        {before && <a className="btn secondary" href={qs({ before: undefined })}>Newest</a>}
        {more && <a className="btn secondary" href={qs({ before: String(entries[entries.length - 1].id) })}>Older activity</a>}
      </div>
      <section className="act-trace">
      <h2>Trace a batch</h2>
      <p className="muted">Follow a batch back to every weigh-in and collector.</p>
      <form className="inline">
        <input name="batch" defaultValue={batch} placeholder="Batch code, e.g. B-PET-2611-00001" style={{ minWidth: "min(280px, 100%)", flex: 1 }} />
        <button>Trace</button>
      </form>
      {batch && !trace && <p className="msg err">No batch with that code that you can see.</p>}
      {trace && (
        <div className="card scroll" style={{ marginTop: "1rem" }}>
          <p>
            <b>{trace.b.code}</b> · {(trace.b.materials as unknown as { name: string })?.name} · {kg(trace.b.weight_kg)} in ·{" "}
            <Status s={trace.b.status} /> {trace.b.verified_at && <>· {kg(trace.b.verified_kg)} verified {day(trace.b.verified_at)}</>}
          </p>
          {trace.b.evidence_hash && <p className="muted" style={{ fontSize: ".75rem" }}>hash {trace.b.evidence_hash}</p>}
          <table>
            <thead><tr><th>Receipt</th><th>Weighed</th><th>Collector</th><th className="num">kg</th><th>Source</th></tr></thead>
            <tbody>
              {trace.lines.map((l, i) => {
                const c = l.collections as unknown as { receipt_no: string; posted_at: string; status: string; collectors: { full_name: string } };
                return (
                  <tr key={i}>
                    <td>{c.receipt_no} {c.status === "reversed" && <Status s="reversed" />}</td>
                    <td>{when(c.posted_at)}</td><td>{c.collectors.full_name}</td>
                    <td className="num">{kg(l.weight_kg)}</td>
                    <td>{l.manual ? <span className="pill warn">manual</span> : <span className="pill good">scale</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      </section>
    </>
  );
}

const tz = { timeZone: "Africa/Nairobi" } as const;
function dayKey(iso: string) {
  const d = new Date(iso).toLocaleDateString("en-CA", tz);
  const today = new Date().toLocaleDateString("en-CA", tz);
  const yest = new Date(Date.now() - 864e5).toLocaleDateString("en-CA", tz);
  if (d === today) return "Today";
  if (d === yest) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric", ...tz });
}
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", ...tz });
const initials = (n: string) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
