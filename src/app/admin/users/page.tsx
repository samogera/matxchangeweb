import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Users & roles" };

const ROLES = ["super_admin", "org_admin", "yard_operator", "finance", "auditor", "driver", "collector", "buyer", "producer", "regulator", "fleet_manager"];
const ROLE_LABEL: Record<string, string> = { super_admin: "Platform admin", org_admin: "Yard / org admin", yard_operator: "Yard operator", finance: "Finance",
  auditor: "Auditor", driver: "Driver", collector: "Collector", buyer: "Recycler", producer: "Producer", regulator: "Regulator", fleet_manager: "Fleet manager" };
const PROVIDER: Record<string, string> = { google: "Google", phone: "Phone", email: "Email", sso: "Company SSO" };
type U = { id: string; email: string | null; phone: string | null; full_name: string | null; role: string; org_id: string | null; org_name: string | null;
  active: boolean; created_at: string; last_sign_in_at: string | null; requested_role: string | null; requested_org: string | null; requested_at: string | null; provider: string };

async function save(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("admin_update_user", { p_user: f.get("id"), p_role: f.get("role"), p_org: f.get("org") || null, p_active: f.get("active") === "on" }, "Saved", "/admin/users");
}
async function approve(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const org = String(f.get("org") ?? "");
  return rpc("approve_access", { p_user: f.get("id"), p_org: org && org !== "new" ? org : null, p_new_org_name: f.get("org_name") || null }, "Approved, access is live", "/admin/users");
}
async function decline(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("decline_access", { p_user: f.get("id") }, "Declined", "/admin/users");
}

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; r?: string; v?: string }> }) {
  await requirePortal("/admin");
  const { q = "", r = "", v = "" } = await searchParams;
  const db = await supabaseServer();
  const [{ data }, { data: orgs }] = await Promise.all([
    db.rpc("admin_people", { p_search: q || null, p_org: null }),
    db.from("organizations").select("id, name").order("name"),
  ]);
  const all = (data ?? []) as U[];
  const pending = all.filter((u) => u.requested_role);
  const users = (v === "pending" ? pending : all).filter((u) => !r || u.role === r);
  const recent = all.filter((u) => u.last_sign_in_at && Date.parse(u.last_sign_in_at) > Date.now() - 7 * 864e5).length;
  const orgOptions = (orgs ?? []) as { id: string; name: string }[];

  return (
    <>
      <PageHeader title="Users & roles" description="Approve access requests, change roles, move people between organizations, or switch access off." />
      <div className="grid">
        <Kpi lead label="People" value={all.length} />
        <Kpi label="Waiting for approval" value={pending.length} hint={pending.length ? "review below" : "all clear"} />
        <Kpi label="Signed in this week" value={recent} />
        <Kpi label="Switched off" value={all.filter((u) => !u.active).length} />
      </div>

      {pending.length > 0 && v !== "pending" && (
        <div className="notice"><b>{pending.length} {pending.length === 1 ? "person is" : "people are"} waiting for access.</b> <Link href="/admin/users?v=pending">Review requests</Link></div>
      )}

      <form className="inline" style={{ margin: "1rem 0" }}>
        <input name="q" defaultValue={q} placeholder="Name, email or phone" style={{ minWidth: 240 }} aria-label="Search people" />
        <select name="r" defaultValue={r} aria-label="Role"><option value="">All roles</option>{ROLES.map((x) => <option key={x} value={x}>{ROLE_LABEL[x]}</option>)}</select>
        <select name="v" defaultValue={v} aria-label="Show"><option value="">Everyone</option><option value="pending">Waiting for approval</option></select>
        <button className="secondary">Filter</button>
      </form>

      <section className="card">
        <div className="scroll">
          <table>
            <thead><tr><th>Person</th><th>Sign-in</th><th>{v === "pending" ? "Request" : "Role, organization and access"}</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="cell-main">{u.full_name ?? "No name"}</div>
                    <div className="cell-sub">{u.email ?? u.phone ?? "—"} · joined {when(u.created_at).split(",")[0]}</div>
                  </td>
                  <td className="cell-sub"><span className="pill">{PROVIDER[u.provider] ?? u.provider}</span><div>{when(u.last_sign_in_at)}</div></td>
                  <td>
                    {u.requested_role && (
                      <div className="request">
                        <div><b>Wants {ROLE_LABEL[u.requested_role] ?? u.requested_role}</b>{u.requested_org && <> for <b>{u.requested_org}</b></>}
                          <span className="cell-sub"> · asked {when(u.requested_at)}</span></div>
                        <div className="inline">
                          <ActionForm action={approve} submit="Approve">
                            <input type="hidden" name="id" value={u.id} />
                            {u.requested_role !== "regulator" && (
                              <>
                                <select name="org" defaultValue="new" aria-label="Organization">
                                  <option value="new">New organization</option>
                                  {orgOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                                </select>
                                <input name="org_name" defaultValue={u.requested_org ?? ""} placeholder="New organization name" aria-label="New organization name" />
                              </>
                            )}
                          </ActionForm>
                          <ActionForm action={decline} submit="Decline" variant="secondary"><input type="hidden" name="id" value={u.id} /></ActionForm>
                        </div>
                      </div>
                    )}
                    {v !== "pending" && (
                      <ActionForm action={save} submit="Save" variant="secondary">
                        <input type="hidden" name="id" value={u.id} />
                        <select name="role" defaultValue={u.role} aria-label="Role">{ROLES.map((x) => <option key={x} value={x}>{ROLE_LABEL[x]}</option>)}</select>
                        <select name="org" defaultValue={u.org_id ?? ""} aria-label="Organization">
                          <option value="">No organization</option>{orgOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                        </select>
                        <label className="check"><input type="checkbox" name="active" defaultChecked={u.active} /> Active</label>
                      </ActionForm>
                    )}
                  </td>
                </tr>
              ))}
              {!users.length && <tr><td colSpan={3} className="empty">{v === "pending" ? "No one is waiting. New requests appear here." : "No one matches."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
