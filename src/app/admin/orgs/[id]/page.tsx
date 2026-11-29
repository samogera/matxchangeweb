import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, toCents, when } from "@/lib/format";
import Kpi from "@/components/Kpi";
import Icon from "@/components/Icon";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

async function saveOrg(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const id = String(f.get("id"));
  const { error } = await db.from("organizations").update({
    name: f.get("name"), kind: f.get("kind"), plan: f.get("plan"), county: f.get("county") || null,
    phone: f.get("phone") || null, email: f.get("email") || null, kra_pin: f.get("kra_pin") || null,
    payout_auto_limit_cents: toCents(f.get("limit")), payouts_enabled: f.get("payouts") === "on",
  }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/admin/orgs/${id}`);
  return { ok: "Saved" };
}
async function invite(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const contact = String(f.get("contact")).trim();
  const { data, error } = await db.functions.invoke("invite-member", {
    body: { email: contact.includes("@") ? contact : undefined, phone: contact.includes("@") ? undefined : contact,
            full_name: f.get("full_name"), role: f.get("role"), org_id: f.get("org_id") },
  });
  if (error || data?.error) return { error: data?.error ?? error?.message };
  revalidatePath(`/admin/orgs/${f.get("org_id")}`);
  return { ok: "Invited" };
}

export default async function OrgDetail({ params }: { params: Promise<{ id: string }> }) {
  await requirePortal("/admin");
  const { id } = await params;
  const db = await supabaseServer();
  const { data: o } = await db.from("organizations").select("*").eq("id", id).maybeSingle();
  if (!o) notFound();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: members }, { data: sites }, { data: recent }, { data: vehicles }, { data: stock }] = await Promise.all([
    db.rpc("admin_users", { p_search: null, p_org: id }),
    db.from("sites").select("id, name, county, ward").eq("org_id", id),
    db.from("collections").select("id, receipt_no, posted_at, total_kg, total_cents, status, collectors(full_name)").eq("org_id", id).order("posted_at", { ascending: false }).limit(10),
    db.from("vehicles").select("id, reg_no, status").eq("org_id", id),
    db.from("v_stock").select("material, on_hand_kg").eq("org_id", id).gt("on_hand_kg", 0),
  ]);
  const { data: month } = await db.from("collections").select("total_kg, total_cents").eq("org_id", id).eq("status", "posted").gte("posted_at", since);
  const kg30 = (month ?? []).reduce((a: number, r: { total_kg: number }) => a + Number(r.total_kg), 0);
  const paid30 = (month ?? []).reduce((a: number, r: { total_cents: number }) => a + Number(r.total_cents), 0);

  return (
    <>
      <div className="crumbs"><Link href="/admin/orgs">Organizations</Link><span>›</span><span>{o.name}</span></div>
      <header className="page-head">
        <div className="titles"><div className="title-row">
          <span className="icon-badge"><Icon name="orgs" /></span>
          <div>
            <div className="title-row"><h1>{o.name}</h1>{o.payouts_enabled ? <span className="pill good">M-Pesa payouts on</span> : <span className="pill">Payouts off</span>}</div>
            <p>{o.kind} · {o.plan} plan · {o.county ?? "county not set"} · joined {when(o.created_at)}</p>
          </div>
        </div></div>
      </header>
      <div className="grid">
        <Kpi lead label="Recovered, 30 days" value={kg(kg30)} hint={`${month?.length ?? 0} receipts`} />
        <Kpi label="Paid to collectors" value={kes(paid30)} hint="last 30 days" />
        <Kpi label="People" value={members?.length ?? 0} hint={`${sites?.length ?? 0} sites`} />
        <Kpi label="Vehicles" value={vehicles?.length ?? 0} hint={`${(vehicles ?? []).filter((v: { status: string }) => v.status === "on_trip").length} on the road`} />
      </div>
      <div className="split">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Recent receipts</h2>
          <div className="scroll"><table>
            <thead><tr><th>Receipt</th><th>Collector</th><th className="num">kg</th><th className="num">Amount</th><th>When</th></tr></thead>
            <tbody>
              {(recent ?? []).map((r: { id: string; receipt_no: string; posted_at: string; total_kg: number; total_cents: number; status: string; collectors: unknown }) => (
                <tr key={r.id}><td>{r.receipt_no} {r.status === "reversed" && <Status s="reversed" />}</td><td>{(r.collectors as { full_name: string })?.full_name}</td>
                  <td className="num">{kg(r.total_kg)}</td><td className="num">{kes(r.total_cents)}</td><td className="cell-sub">{when(r.posted_at)}</td></tr>
              ))}
              {!recent?.length && <tr><td colSpan={5} className="empty">No receipts yet.</td></tr>}
            </tbody>
          </table></div>
          <h2>People</h2>
          <div className="scroll"><table>
            <thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th></tr></thead>
            <tbody>
              {(members ?? []).map((m: { id: string; full_name: string | null; email: string | null; phone: string | null; role: string; last_sign_in_at: string | null }) => (
                <tr key={m.id}><td className="cell-main">{m.full_name ?? "—"}<div className="cell-sub">{m.email ?? m.phone}</div></td><td>{m.role.replace("_", " ")}</td><td className="cell-sub">{when(m.last_sign_in_at)}</td></tr>
              ))}
            </tbody>
          </table></div>
          <ActionForm action={invite} submit="Invite" variant="secondary">
            <input type="hidden" name="org_id" value={o.id} />
            <input name="full_name" placeholder="Full name" required />
            <input name="contact" placeholder="Email or +2547…" required />
            <select name="role" aria-label="Role">
              {["org_admin", "yard_operator", "finance", "auditor", "driver", "buyer", "producer", "regulator"].map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}
            </select>
          </ActionForm>
        </section>
        <div>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Settings</h2>
            <ActionForm action={saveOrg} submit="Save" className="stack">
              <input type="hidden" name="id" value={o.id} />
              <label>Name<input name="name" defaultValue={o.name} /></label>
              <label>Type<select name="kind" defaultValue={o.kind}>{["yard", "aggregator", "recycler", "producer", "pro", "county"].map((k) => <option key={k}>{k}</option>)}</select></label>
              <label>Plan<select name="plan" defaultValue={o.plan}>{["pilot", "starter", "growth", "enterprise"].map((p) => <option key={p}>{p}</option>)}</select></label>
              <label>County<input name="county" defaultValue={o.county ?? ""} /></label>
              <label>Phone<input name="phone" defaultValue={o.phone ?? ""} /></label>
              <label>Email<input name="email" defaultValue={o.email ?? ""} /></label>
              <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={o.kra_pin ?? ""} /></label>
              <label>Auto-pay limit (KES)<input name="limit" defaultValue={Number(o.payout_auto_limit_cents) / 100} /></label>
              <label className="check"><input type="checkbox" name="payouts" defaultChecked={o.payouts_enabled} /> M-Pesa payouts switched on</label>
            </ActionForm>
          </section>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Stock on hand</h2>
            <dl className="facts">{(stock ?? []).map((s: { material: string; on_hand_kg: number }) => <div key={s.material} style={{ display: "contents" }}><dt>{s.material}</dt><dd>{kg(s.on_hand_kg)}</dd></div>)}</dl>
            {!stock?.length && <p className="muted">Nothing in stock.</p>}
            <h2>Sites</h2>
            <ul className="feed">{(sites ?? []).map((s: { id: string; name: string; county: string | null; ward: string | null }) => <li key={s.id}><span>{s.name}</span><time>{[s.ward, s.county].filter(Boolean).join(", ")}</time></li>)}</ul>
          </section>
        </div>
      </div>
    </>
  );
}
