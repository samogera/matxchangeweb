import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Users & roles" };

const ROLES = ["super_admin", "org_admin", "yard_operator", "finance", "auditor", "driver", "collector", "buyer", "producer", "regulator"];
type U = { id: string; email: string | null; phone: string | null; full_name: string | null; role: string; org_id: string | null; org_name: string | null; active: boolean; created_at: string; last_sign_in_at: string | null };

async function save(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("admin_update_user", { p_user: f.get("id"), p_role: f.get("role"), p_org: f.get("org") || null, p_active: f.get("active") === "on" }, "Saved", "/admin/users");
}

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; r?: string }> }) {
  await requirePortal("/admin");
  const { q = "", r = "" } = await searchParams;
  const db = await supabaseServer();
  const [{ data }, { data: orgs }] = await Promise.all([
    db.rpc("admin_users", { p_search: q || null, p_org: null }),
    db.from("organizations").select("id, name").order("name"),
  ]);
  const all = (data ?? []) as U[];
  const users = r ? all.filter((u) => u.role === r) : all;
  const recent = all.filter((u) => u.last_sign_in_at && Date.parse(u.last_sign_in_at) > Date.now() - 7 * 864e5).length;

  return (
    <>
      <PageHeader title="Users & roles" description="Everyone with a MatXchange login. Change roles, move people between organizations, or switch access off." />
      <div className="grid">
        <Kpi lead label="People" value={all.length} />
        <Kpi label="Signed in this week" value={recent} />
        <Kpi label="Without an organization" value={all.filter((u) => !u.org_id && u.role !== "super_admin").length} hint="need assigning" />
        <Kpi label="Switched off" value={all.filter((u) => !u.active).length} />
      </div>
      <form className="inline" style={{ marginBottom: "1rem" }}>
        <input name="q" defaultValue={q} placeholder="Name, email or phone" style={{ minWidth: 260 }} />
        <select name="r" defaultValue={r}><option value="">All roles</option>{ROLES.map((x) => <option key={x} value={x}>{x.replace("_", " ")}</option>)}</select>
        <button className="secondary">Filter</button>
      </form>
      <section className="card">
        <div className="scroll">
          <table>
            <thead><tr><th>Person</th><th>Last sign-in</th><th>Role, organization and access</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><div className="cell-main">{u.full_name ?? "No name"}</div><div className="cell-sub">{u.email ?? u.phone ?? "—"} · joined {when(u.created_at).split(",")[0]}</div></td>
                  <td className="cell-sub">{when(u.last_sign_in_at)}</td>
                  <td>
                    <ActionForm action={save} submit="Save" variant="secondary">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} aria-label="Role">{ROLES.map((x) => <option key={x} value={x}>{x.replace("_", " ")}</option>)}</select>
                      <select name="org" defaultValue={u.org_id ?? ""} aria-label="Organization">
                        <option value="">No organization</option>{(orgs ?? []).map((o: { id: string; name: string }) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                      <label className="check"><input type="checkbox" name="active" defaultChecked={u.active} /> Active</label>
                    </ActionForm>
                  </td>
                </tr>
              ))}
              {!users.length && <tr><td colSpan={3} className="empty">No one matches.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
