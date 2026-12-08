import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import { KIND_LABEL, REPORT_STEPS } from "@/lib/reports";
import Status from "@/components/Status";
import LiveMap from "@/components/LiveMap";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Report" };

async function move(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const id = String(f.get("id"));
  return rpc("move_report", { p_report: id, p_status: f.get("status"), p_note: f.get("note") || null, p_assign: f.get("assign") || null },
    "Report updated", `/reports/${id}`);
}

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMe();
  const { id } = await params;
  const db = await supabaseServer();
  const { data: r } = await db.from("waste_reports").select("*, assigned:organizations!waste_reports_assigned_org_id_fkey(name)").eq("id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: events }, { data: orgs }] = await Promise.all([
    db.from("report_events").select("id, status, label, at").eq("report_id", id).order("at"),
    db.from("organizations").select("id, name, kind").not("is_demo", "is", true).neq("kind", "platform").order("name"),
  ]);
  const idx = REPORT_STEPS.findIndex((s) => s[0] === r.status);
  const ev = (events ?? []) as { id: number; status: string | null; label: string; at: string }[];
  const canAssign = ["super_admin", "regulator"].includes(me.role);
  const reviewer = canAssign || (r.assigned_org_id && r.assigned_org_id === me.org_id);

  return (
    <>
      <div className="crumbs"><Link href="/reports">Reports</Link><span>›</span><span>{r.ref}</span></div>
      <div className="split">
        <section className="card">
          <div className="title-row"><h1 style={{ fontSize: "var(--step-3)" }}>{KIND_LABEL[r.kind]}</h1><Status s={r.status} /></div>
          <p className="muted" style={{ margin: ".3rem 0 0" }}>{r.ref} · filed {when(r.created_at)}</p>

          <div className="stepper" aria-label="Progress">
            {REPORT_STEPS.map(([key, label], i) => (
              <div key={key} className={i <= idx ? "done" : ""}><span />{label}</div>
            ))}
          </div>

          <dl className="facts">
            <dt>Waste</dt><dd>{(r.waste_types as string[]).join(", ")}</dd>
            <dt>Amount</dt><dd>{r.quantity_band ?? "—"}</dd>
            <dt>Urgency</dt><dd><span className={`pill ${r.urgency === "high" ? "bad" : r.urgency === "low" ? "" : "warn"}`}>{r.urgency === "high" ? "Urgent" : r.urgency === "low" ? "Can wait" : "This week"}</span></dd>
            <dt>Where</dt><dd>{[r.location_name, r.county].filter(Boolean).join(", ") || "—"}</dd>
            <dt>Assigned to</dt><dd>{(r.assigned as { name: string } | null)?.name ?? "Not assigned yet"}</dd>
          </dl>
          {r.description && (<><h2>Description</h2><p style={{ marginTop: 0, color: "var(--graphite-2)" }}>{r.description}</p></>)}

          <h2>Progress</h2>
          <ol className="checks">
            {REPORT_STEPS.map(([key, label, hint], i) => {
              const e = [...ev].reverse().find((x) => x.status === key);
              return (
                <li key={key} className={i < idx || (i === idx && key === "closed") ? "done" : i === idx ? "now" : ""}>
                  <span className="c" aria-hidden="true" />
                  <div><div className="t">{e?.label ?? label}</div><div className="d">{hint}</div></div>
                  <time>{e ? when(e.at) : ""}</time>
                </li>
              );
            })}
          </ol>
        </section>

        <div>
          {r.lat != null && (
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Location</h2>
              <LiveMap places={[{ lat: Number(r.lat), lng: Number(r.lng), label: r.location_name ?? r.ref, kind: "report" }]} height={260} live={false} />
              <p className="muted" style={{ margin: ".5rem 0 0", fontSize: "var(--step--1)" }}>
                <a href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`} target="_blank" rel="noreferrer">Open in Google Maps</a>
              </p>
            </section>
          )}
          {reviewer && r.status !== "closed" && (
            <section className="card">
              <h2 style={{ marginTop: 0 }}>Update this report</h2>
              <ActionForm action={move} submit="Save update" className="stack">
                <input type="hidden" name="id" value={r.id} />
                <label>New status
                  <select name="status" defaultValue={REPORT_STEPS[Math.min(idx + 1, 3)][0]}>
                    {REPORT_STEPS.slice(1).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </label>
                {canAssign && (
                  <label>Assign to
                    <select name="assign" defaultValue={r.assigned_org_id ?? ""}>
                      <option value="">Keep as is</option>
                      {(orgs ?? []).map((o: { id: string; name: string }) => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                  </label>
                )}
                <label>Note for the timeline<input name="note" placeholder="e.g. County crew cleared the site" /></label>
              </ActionForm>
            </section>
          )}
          <section className="card">
            <h2 style={{ marginTop: 0 }}>History</h2>
            <ol className="timeline">
              {ev.map((e) => <li key={e.id}><span className="t">{e.label}</span><time>{when(e.at)}</time></li>)}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
