import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Organizations" };

type Row = { id: string; name: string; kind: string; plan: string; county: string | null; payouts_enabled: boolean; created_at: string; members: number; collectors: number; kg_30d: number; paid_cents_30d: number; last_intake: string | null };
const KINDS: [string, string][] = [["all", "All"], ["yard", "Yards"], ["aggregator", "Aggregators"], ["recycler", "Recyclers"], ["producer", "Producers"], ["pro", "PROs"], ["county", "Counties"]];

async function createOrg(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const kind = String(f.get("kind"));
  const { data, error } = await db.from("organizations")
    .insert({ name: f.get("name"), kind, county: f.get("county") || null, plan: f.get("plan"), phone: f.get("phone") || null, email: f.get("email") || null })
    .select("id").single();
  if (error) return { error: error.message };
  if (f.get("admin_email")) {
    const role = kind === "recycler" ? "buyer" : kind === "producer" || kind === "pro" ? "producer" : kind === "county" ? "regulator" : "org_admin";
    const { data: r, error: e2 } = await db.functions.invoke("invite-member", {
      body: { email: f.get("admin_email"), full_name: f.get("admin_name") || null, role, org_id: data.id },
    });
    if (e2 || r?.error) return { error: `Organization created, but the invite failed: ${r?.error ?? e2?.message}` };
  }
  revalidatePath("/admin/orgs");
  return { ok: "Organization created" };
}

export default async function Orgs({ searchParams }: { searchParams: Promise<{ k?: string; q?: string }> }) {
  await requirePortal("/admin");
  const { k = "all", q = "" } = await searchParams;
  const db = await supabaseServer();
  const [{ data }, { data: rr }] = await Promise.all([db.rpc("admin_org_table"), db.rpc("admin_org_roles")]);
  const roles = new Map<string, { role: string; people: number }[]>();
  ((rr ?? []) as { org_id: string; role: string; people: number }[]).forEach((x) => roles.set(x.org_id, [...(roles.get(x.org_id) ?? []), { role: x.role, people: Number(x.people) }]));
  const RL: Record<string, string> = { org_admin: "admin", yard_operator: "operator", finance: "finance", auditor: "auditor", driver: "driver", buyer: "buyer", producer: "producer", regulator: "regulator", collector: "collector", super_admin: "platform" };
  const all = (data ?? []) as Row[];
  const rows = all.filter((o) => (k === "all" || o.kind === k) && (!q || o.name.toLowerCase().includes(q.toLowerCase())));
  const live = all.filter((o) => o.last_intake && Date.parse(o.last_intake) > Date.now() - 7 * 864e5).length;

  return (
    <>
      <PageHeader title="Organizations" description="Yards, recyclers, producers and counties on MatXchange.">
        <a className="btn" href="#new">Add organization</a>
      </PageHeader>
      <div className="grid">
        <Kpi lead label="Organizations" value={all.length} />
        <Kpi label="Active this week" value={live} hint="weighed material in the last 7 days" />
        <Kpi label="Payouts switched on" value={all.filter((o) => o.payouts_enabled).length} />
        <Kpi label="Collectors" value={all.reduce((a, o) => a + Number(o.collectors), 0)} />
      </div>
      <div className="row" style={{ marginBottom: "1rem" }}>
        <nav className="seg" style={{ margin: 0 }} aria-label="Type">
          {KINDS.map(([key, label]) => (
            <Link key={key} href={`/admin/orgs?k=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={key === k ? "page" : undefined}>
              {label}<span className="n">{key === "all" ? all.length : all.filter((o) => o.kind === key).length}</span>
            </Link>
          ))}
        </nav>
        <span className="spacer" />
        <form className="inline"><input type="hidden" name="k" value={k} /><input name="q" defaultValue={q} placeholder="Search by name" /><button className="secondary">Search</button></form>
      </div>
      <section className="card">
        <div className="scroll">
          <table>
            <thead><tr><th>Organization</th><th>Type</th><th>Plan</th><th>Team by role</th><th className="num">Collectors</th><th className="num">kg, 30 days</th><th className="num">Paid, 30 days</th><th>Last intake</th><th>M-Pesa</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td><Link className="row-link" href={`/admin/orgs/${o.id}`}>{o.name}</Link><div className="cell-sub">{o.county ?? "—"} · since {when(o.created_at).split(",")[0]}</div></td>
                  <td>{o.kind}</td><td><span className="pill">{o.plan}</span></td>
                  <td>{(roles.get(o.id) ?? []).length ? <div className="rolechips">{(roles.get(o.id) ?? []).map((r) => <span key={r.role}><b>{r.people}</b> {RL[r.role] ?? r.role}</span>)}</div> : <span className="cell-sub">No one yet</span>}</td><td className="num">{o.collectors}</td>
                  <td className="num">{kg(o.kg_30d)}</td><td className="num">{kes(o.paid_cents_30d)}</td>
                  <td className="cell-sub">{when(o.last_intake)}</td>
                  <td>{o.payouts_enabled ? <span className="pill good">On</span> : <span className="pill">Off</span>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={9} className="empty">No organizations match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card" id="new">
        <h2 style={{ marginTop: 0 }}>Add an organization</h2>
        <ActionForm action={createOrg} submit="Create organization" className="grid-form">
          <label>Name<input name="name" required /></label>
          <label>Type
            <select name="kind">
              <option value="yard">Yard</option><option value="aggregator">Aggregator</option><option value="recycler">Recycler (buyer)</option>
              <option value="producer">Producer</option><option value="pro">PRO</option><option value="county">County / regulator</option>
            </select>
          </label>
          <label>Plan<select name="plan"><option>pilot</option><option>starter</option><option>growth</option><option>enterprise</option></select></label>
          <label>County<input name="county" /></label>
          <label>Phone<input name="phone" /></label>
          <label>Email<input name="email" type="email" /></label>
          <label>First user's email<input name="admin_email" type="email" /></label>
          <label>First user's name<input name="admin_name" /></label>
        </ActionForm>
        <p className="muted" style={{ marginBottom: 0 }}>The first user is invited by email with the right role for the organization type.</p>
      </section>
    </>
  );
}
