import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";

export const metadata = { title: "System health" };

type H = {
  jobs: { name: string; schedule: string; active: boolean; last_status: string | null; last_run: string | null; last_message: string | null }[];
  calls_last_hour: { status: number | null; n: number; sample: string | null }[];
  last_call: { status: number | null; at: string; body: string | null } | null;
  payouts_stuck: number; payouts_queued: number; payouts_failed: number; sms_queued: number; sms_failed: number;
  scales: { name: string; org: string; last_seen: string | null; active: boolean }[];
};

export default async function System() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const { data, error } = await db.rpc("admin_system_health");
  const h = (data ?? {}) as H;
  const body = h.last_call?.body ?? "";
  const daraja = body.includes("Daraja credentials not set") ? "not connected" : h.payouts_queued || h.payouts_failed || body ? "connected" : "unknown";
  const ok = (h.calls_last_hour ?? []).filter((c) => c.status && c.status < 300).reduce((a, c) => a + c.n, 0);
  const bad = (h.calls_last_hour ?? []).filter((c) => !c.status || c.status >= 300).reduce((a, c) => a + c.n, 0);

  return (
    <>
      <PageHeader title="System health" description="Background jobs, integrations and queues, checked live." />
      {error && <div className="banner">{error.message}</div>}
      <div className="insights" style={{ marginBottom: "1rem" }}>
        <div className={`insight ${bad ? "bad" : "good"}`}><div className="k">Background jobs</div><div className="v">{ok} healthy calls, {bad} failed</div><p>in the last hour</p></div>
        <div className={`insight ${daraja === "connected" ? "good" : "warn"}`}><div className="k">M-Pesa (Daraja)</div><div className="v">{daraja === "connected" ? "Connected" : "Credentials not set"}</div><p>Add the Daraja secrets in Supabase to start paying out.</p></div>
        <div className={`insight ${h.sms_failed ? "bad" : h.sms_queued ? "warn" : "good"}`}><div className="k">SMS</div><div className="v">{h.sms_queued ?? 0} queued, {h.sms_failed ?? 0} failed</div><p>Africa's Talking delivers receipts and payment confirmations.</p></div>
        <div className={`insight ${h.payouts_stuck ? "bad" : "good"}`}><div className="k">Payouts</div><div className="v">{h.payouts_stuck ?? 0} stuck</div><p>{h.payouts_queued ?? 0} queued, {h.payouts_failed ?? 0} failed</p></div>
      </div>
      <div className="split even">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Scheduled jobs</h2>
          <table>
            <thead><tr><th>Job</th><th>Runs</th><th>Last run</th><th>Result</th></tr></thead>
            <tbody>
              {(h.jobs ?? []).map((j) => (
                <tr key={j.name}><td className="cell-main">{j.name}</td><td className="mono">{j.schedule}</td><td className="cell-sub">{when(j.last_run)}</td>
                  <td>{j.last_status === "succeeded" ? <span className="pill good">OK</span> : j.last_status ? <span className="pill bad" title={j.last_message ?? ""}>{j.last_status}</span> : <span className="pill">waiting</span>}</td></tr>
              ))}
            </tbody>
          </table>
          {h.last_call && <p className="muted" style={{ fontSize: "var(--step--1)" }}>Last function reply ({h.last_call.status}, {when(h.last_call.at)}): <span className="mono">{h.last_call.body}</span></p>}
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Scales</h2>
          <table>
            <thead><tr><th>Scale</th><th>Yard</th><th>Last reading</th></tr></thead>
            <tbody>
              {(h.scales ?? []).map((s, i) => {
                const fresh = s.last_seen && Date.parse(s.last_seen) > Date.now() - 864e5;
                return <tr key={i}><td className="cell-main">{s.name}</td><td>{s.org}</td><td>{fresh ? <span className="pill good">{when(s.last_seen)}</span> : <span className="pill">{s.last_seen ? when(s.last_seen) : "never"}</span>}</td></tr>;
              })}
              {!h.scales?.length && <tr><td colSpan={3} className="empty">No scales connected yet.</td></tr>}
            </tbody>
          </table>
          <div className="grid" style={{ marginTop: "1rem", marginBottom: 0 }}>
            <Kpi label="Payouts queued" value={h.payouts_queued ?? 0} />
            <Kpi label="SMS queued" value={h.sms_queued ?? 0} />
          </div>
        </section>
      </div>
    </>
  );
}
