import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, normalisePhone, toCents, when } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function saveOrg(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("organizations").update({
    phone: f.get("phone") || null, email: f.get("email") || null, kra_pin: f.get("kra_pin") || null,
    payout_auto_limit_cents: toCents(f.get("limit")),
  }).eq("id", String(f.get("org_id")));
  if (error) return { error: error.message };
  revalidatePath("/org/settings");
  return { ok: "Saved" };
}

async function setFleet(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const on = f.get("has_fleet") === "true";
  const { error } = await db.from("organizations").update({ has_fleet: on }).eq("id", String(f.get("org_id")));
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: on ? "Fleet turned on. Trucks, drivers and tracking are in the menu." : "Fleet turned off." };
}

async function addSite(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("sites").insert({ org_id: f.get("org_id"), name: f.get("name"), county: f.get("county") || null, ward: f.get("ward") || null });
  if (error) return { error: error.message };
  revalidatePath("/org/settings");
  return { ok: "Site added" };
}

async function addScale(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { data, error } = await db.from("scales")
    .insert({ org_id: f.get("org_id"), site_id: f.get("site_id"), name: f.get("name"), capacity_kg: Number(f.get("capacity")) || null })
    .select("id").single();
  if (error) return { error: error.message };
  const { data: secret, error: e2 } = await db.rpc("scale_secret", { p_scale: data.id });
  if (e2) return { error: e2.message };
  revalidatePath("/org/settings");
  return { ok: `Scale added. ID ${data.id} · secret ${secret} — copy both into the scale bridge now.` };
}

async function revealSecret(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { data, error } = await db.rpc("scale_secret", { p_scale: f.get("id"), p_rotate: f.get("rotate") === "1" });
  if (error) return { error: error.message };
  return { ok: `Secret: ${data}` };
}

async function invite(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const contact = String(f.get("contact") ?? "").trim();
  const phone = contact.includes("@") ? null : normalisePhone(contact);
  if (!contact.includes("@") && !phone) return { error: "Enter an email address or a Kenyan mobile number." };
  const { data, error } = await db.functions.invoke("invite-member", {
    body: { email: phone ? undefined : contact, phone: phone ? `+${phone}` : undefined, full_name: f.get("full_name"),
            role: f.get("role"), site_id: f.get("site_id") || null },
  });
  if (error || data?.error) return { error: data?.error ?? error?.message };
  revalidatePath("/org/settings");
  return { ok: phone ? "Added. They can sign in with their phone number." : "Invitation email sent." };
}

async function changeRole(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("set_member_role", { p_user: f.get("id"), p_role: f.get("role"), p_site: f.get("site_id") || null }, "Role updated", "/org/settings");
}

const ROLES = ["org_admin", "yard_operator", "fleet_manager", "finance", "auditor", "driver"];

export default async function Settings() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const [{ data: org }, { data: sites }, { data: scales }, { data: team }] = await Promise.all([
    db.from("organizations").select("*").eq("id", me.org_id!).single(),
    db.from("sites").select("id, name, county, ward").eq("org_id", me.org_id!).order("name"),
    db.from("scales").select("id, name, site_id, last_seen_at, active").eq("org_id", me.org_id!).order("name"),
    db.from("profiles").select("id, full_name, phone, role, site_id").eq("org_id", me.org_id!).order("full_name"),
  ]);
  const siteName = new Map<string, string>((sites ?? []).map((s: { id: string; name: string }) => [s.id, s.name] as const));
  const siteOptions = (sites ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>);

  return (
    <>
      <h1>Team, sites and settings</h1>

      <h2>Organization</h2>
      <div className="card">
        <ActionForm action={saveOrg} submit="Save">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Phone<input name="phone" defaultValue={org?.phone ?? ""} /></label>
          <label>Email<input name="email" defaultValue={org?.email ?? ""} /></label>
          <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={org?.kra_pin ?? ""} /></label>
          <label>Auto-pay limit (KES)<input name="limit" inputMode="numeric" defaultValue={(org?.payout_auto_limit_cents ?? 0) / 100} style={{ width: 120 }} /></label>
        </ActionForm>
        <p className="muted">
          Receipts up to {kes(org?.payout_auto_limit_cents)} are paid automatically; above that finance approves.
          M-Pesa payouts are {org?.payouts_enabled ? "switched on" : "switched off until MatXchange activates your B2C shortcode"}.
        </p>
      </div>

      <h2 id="fleet">Fleet</h2>
      <div className="card">
        <p style={{ marginTop: 0 }}>{org?.has_fleet
          ? "Your organization runs its own vehicles. Fleet, trips and live tracking are switched on."
          : "Do you run your own trucks or pickups? Turn this on to add vehicles and drivers, plan trips and track them live."}</p>
        <ActionForm action={setFleet} submit={org?.has_fleet ? "We no longer run vehicles" : "Yes, we have vehicles"} variant={org?.has_fleet ? "secondary" : undefined}>
          <input type="hidden" name="org_id" value={me.org_id!} />
          <input type="hidden" name="has_fleet" value={org?.has_fleet ? "false" : "true"} />
        </ActionForm>
      </div>

      <h2>Team</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Role and site</th></tr></thead>
          <tbody>
            {(team ?? []).map((p) => (
              <tr key={p.id}>
                <td>{p.full_name ?? "—"}</td><td>{p.phone ?? "—"}</td>
                <td>
                  <ActionForm action={changeRole} submit="Update" variant="secondary">
                    <input type="hidden" name="id" value={p.id} />
                    <select name="role" defaultValue={p.role}>{ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}</select>
                    <select name="site_id" defaultValue={p.site_id ?? ""}><option value="">All sites</option>{siteOptions}</select>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>Invite someone</h2>
        <ActionForm action={invite} submit="Invite">
          <label>Full name<input name="full_name" required /></label>
          <label>Email or phone<input name="contact" required /></label>
          <label>Role<select name="role">{ROLES.map((r) => <option key={r} value={r}>{r.replace("_", " ")}</option>)}</select></label>
          <label>Site<select name="site_id"><option value="">All sites</option>{siteOptions}</select></label>
        </ActionForm>
      </div>

      <h2>Sites</h2>
      <div className="card">
        <table>
          <tbody>{(sites ?? []).map((s) => <tr key={s.id}><td>{s.name}</td><td>{[s.ward, s.county].filter(Boolean).join(", ")}</td></tr>)}</tbody>
        </table>
        <ActionForm action={addSite} submit="Add site">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Name<input name="name" required /></label>
          <label>County<input name="county" /></label>
          <label>Ward<input name="ward" /></label>
        </ActionForm>
      </div>

      <h2>Scales</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Scale</th><th>Site</th><th>Last reading</th><th>Bridge secret</th></tr></thead>
          <tbody>
            {(scales ?? []).map((s) => (
              <tr key={s.id}>
                <td>{s.name}<div className="muted" style={{ fontFamily: "monospace", fontSize: ".75rem" }}>{s.id}</div></td>
                <td>{siteName.get(s.site_id)}</td>
                <td>{when(s.last_seen_at)}</td>
                <td>
                  <ActionForm action={revealSecret} submit="Show" variant="secondary"><input type="hidden" name="id" value={s.id} /></ActionForm>
                  <ActionForm action={revealSecret} submit="Rotate" variant="danger" confirm="Rotate the secret? The bridge stops working until you update it.">
                    <input type="hidden" name="id" value={s.id} /><input type="hidden" name="rotate" value="1" />
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ActionForm action={addScale} submit="Add scale">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <label>Name<input name="name" required placeholder="Platform scale 1" /></label>
          <label>Site<select name="site_id" required>{siteOptions}</select></label>
          <label>Capacity (kg)<input name="capacity" inputMode="numeric" style={{ width: 100 }} /></label>
        </ActionForm>
      </div>
    </>
  );
}
