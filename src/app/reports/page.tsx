import Link from "next/link";
import { requireMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Status from "@/components/Status";
import { KIND_LABEL } from "@/lib/reports";

export const metadata = { title: "Reports" };


type R = { id: string; ref: string; kind: string; waste_types: string[]; quantity_band: string | null; urgency: string; county: string | null; location_name: string | null; status: string; created_at: string };

export default async function Reports({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const me = await requireMe();
  const { s = "open" } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("waste_reports").select("id, ref, kind, waste_types, quantity_band, urgency, county, location_name, status, created_at")
    .order("created_at", { ascending: false }).limit(300);
  const all = (data ?? []) as R[];
  const list = all.filter((r) => s === "all" ? true : s === "open" ? r.status !== "closed" : r.status === s);
  const reviewer = ["super_admin", "regulator"].includes(me.role);
  const n = (st: string) => all.filter((r) => r.status === st).length;

  return (
    <>
      <PageHeader title="Waste reports" description={reviewer ? "Every report filed on MatXchange. Review, act and close them." : "Reports you and your organization have filed."}>
        {reviewer && <Link className="btn secondary" href="/map">Network map</Link>}
        <Link className="btn accent" href="/reports/new">Report waste</Link>
      </PageHeader>
      <div className="grid">
        <Kpi lead label="Open" value={all.length - n("closed")} hint={`${all.filter((r) => r.urgency === "high" && r.status !== "closed").length} urgent`} />
        <Kpi label="Submitted" value={n("submitted")} hint="waiting for review" />
        <Kpi label="Under review" value={n("under_review")} />
        <Kpi label="Action taken" value={n("actioned")} hint={`${n("closed")} closed`} />
      </div>
      <nav className="seg" aria-label="Filter reports">
        {[["open", "Open"], ["submitted", "Submitted"], ["under_review", "Under review"], ["actioned", "Action taken"], ["closed", "Closed"], ["all", "All"]].map(([k, l]) => (
          <Link key={k} href={`/reports?s=${k}`} aria-current={k === s ? "page" : undefined}>{l}</Link>
        ))}
      </nav>
      <section className="card">
        <div className="scroll">
          <table>
            <thead><tr><th>Report</th><th>Waste</th><th>Where</th><th>Urgency</th><th>Status</th><th>Filed</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td><Link className="row-link" href={`/reports/${r.id}`}>{KIND_LABEL[r.kind]}</Link><div className="cell-sub">{r.ref}</div></td>
                  <td>{r.waste_types.join(", ")}<div className="cell-sub">{r.quantity_band}</div></td>
                  <td>{[r.location_name, r.county].filter(Boolean).join(", ") || "—"}</td>
                  <td><span className={`pill ${r.urgency === "high" ? "bad" : r.urgency === "low" ? "" : "warn"}`}>{r.urgency === "high" ? "Urgent" : r.urgency === "low" ? "Can wait" : "This week"}</span></td>
                  <td><Status s={r.status} /></td>
                  <td className="cell-sub">{when(r.created_at)}</td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={6} className="empty">No reports here. Spotted waste that needs attention? <Link href="/reports/new">Report it</Link>.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
