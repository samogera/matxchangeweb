import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kes, kg } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

async function createOrg(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { data, error } = await db.from("organizations")
    .insert({ name: f.get("name"), kind: f.get("kind"), county: f.get("county") || null, plan: f.get("plan") })
    .select("id").single();
  if (error) return { error: error.message };
  if (f.get("admin_email")) {
    const { data: r, error: e2 } = await db.functions.invoke("invite-member", {
      body: { email: f.get("admin_email"), full_name: f.get("admin_name") || null, role: f.get("kind") === "recycler" ? "buyer" : f.get("kind") === "producer" || f.get("kind") === "pro" ? "producer" : "org_admin", org_id: data.id },
    });
    if (e2 || r?.error) return { error: `Org created, invite failed: ${r?.error ?? e2?.message}` };
  }
  revalidatePath("/admin");
  return { ok: "Organization created" };
}

async function togglePayouts(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("organizations").update({ payouts_enabled: f.get("on") === "1" }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/admin");
  return { ok: "Updated" };
}

export default async function Admin() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [{ data: orgs }, { data: intake }] = await Promise.all([
    db.from("organizations").select("id, name, kind, plan, county, payouts_enabled, created_at").order("created_at", { ascending: false }),
    db.from("v_daily_intake").select("org_id, kg, cents").gte("day", since),
  ]);
  const byOrg = new Map<string, { kg: number; cents: number }>();
  for (const r of intake ?? []) {
    const cur = byOrg.get(r.org_id) ?? { kg: 0, cents: 0 };
    byOrg.set(r.org_id, { kg: cur.kg + Number(r.kg), cents: cur.cents + Number(r.cents) });
  }
  const platformKg = [...byOrg.values()].reduce((s, v) => s + v.kg, 0);

  return (
    <>
      <h1>Platform</h1>
      <div className="grid">
        <div className="card stat"><div className="label">Organizations</div><div className="value">{orgs?.length ?? 0}</div></div>
        <div className="card stat"><div className="label">Intake, last 30 days</div><div className="value">{kg(platformKg)}</div></div>
      </div>

      <h2>New organization</h2>
      <div className="card">
        <ActionForm action={createOrg} submit="Create">
          <label>Name<input name="name" required /></label>
          <label>Type
            <select name="kind">
              <option value="yard">Yard</option><option value="aggregator">Aggregator</option><option value="recycler">Recycler (buyer)</option>
              <option value="producer">Producer</option><option value="pro">PRO</option><option value="county">County</option>
            </select>
          </label>
          <label>Plan<select name="plan"><option>pilot</option><option>starter</option><option>growth</option><option>enterprise</option></select></label>
          <label>County<input name="county" /></label>
          <label>First user email<input name="admin_email" type="email" /></label>
          <label>First user name<input name="admin_name" /></label>
        </ActionForm>
      </div>

      <h2>Organizations</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Name</th><th>Type</th><th>Plan</th><th className="num">30-day kg</th><th className="num">30-day paid</th><th>Since</th><th>M-Pesa payouts</th></tr></thead>
          <tbody>
            {(orgs ?? []).map((o) => (
              <tr key={o.id}>
                <td>{o.name}<div className="muted">{o.county}</div></td><td>{o.kind}</td><td>{o.plan}</td>
                <td className="num">{kg(byOrg.get(o.id)?.kg ?? 0)}</td><td className="num">{kes(byOrg.get(o.id)?.cents ?? 0)}</td>
                <td>{day(o.created_at)}</td>
                <td>
                  {["yard", "aggregator"].includes(o.kind) && (
                    <ActionForm action={togglePayouts} submit={o.payouts_enabled ? "Switch off" : "Switch on"} variant={o.payouts_enabled ? "danger" : undefined}>
                      <input type="hidden" name="id" value={o.id} /><input type="hidden" name="on" value={o.payouts_enabled ? "0" : "1"} />
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
