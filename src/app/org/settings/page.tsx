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

  const LABEL: Record<string, [string, string]> = {
    org_admin: ["Admin", "Everything, including team, prices and settings"], yard_operator: ["Yard operator", "Weigh-ins, receipts and collectors"],
    fleet_manager: ["Fleet manager", "Vehicles, drivers, trips and businesses"], finance: ["Finance", "Payouts, invoices and finances"],
    auditor: ["Auditor", "Reads everything, changes nothing"], driver: ["Driver", "Their vehicle and trips"],
  };
  const initials = (n: string | null) => (n ?? "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const byRole = ROLES.map((r) => [r, (team ?? []).filter((p) => p.role === r).length] as const).filter(([, n]) => n > 0);

  return (
    <div className="st">
      <header className="page-head"><div className="titles"><h1>Settings</h1><p>Your organization, who has access, sites, scales and how payments work.</p></div></header>
      <div className="st-body">
        <nav className="st-nav" aria-label="Settings sections">
          <a href="#org">Organization</a><a href="#team">Team and access</a><a href="#payments">Payments</a><a href="#sites">Sites</a><a href="#scales">Scales</a><a href="#fleet">Fleet</a><a href="#more">More</a>
        </nav>
        <div className="st-main">
          <section className="card st-sec" id="org">
            <div className="st-h"><h2>Organization</h2><p>How clients, buyers and MatXchange reach you.</p></div>
            <ActionForm action={saveOrg} submit="Save" className="grid-form">
              <input type="hidden" name="org_id" value={me.org_id!} />
              <input type="hidden" name="limit" value={(org?.payout_auto_limit_cents ?? 0) / 100} />
              <label>Phone<input name="phone" defaultValue={org?.phone ?? ""} inputMode="tel" /></label>
              <label>Email <span className="opt">optional</span><input name="email" type="email" defaultValue={org?.email ?? ""} /></label>
              <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={org?.kra_pin ?? ""} placeholder="P051234567X" /></label>
            </ActionForm>
            <p className="form-note">Your name, county and map location are on the <a href="/company">Organization profile</a>. The KRA PIN only appears on invoices you send.</p>
          </section>

          <section className="card st-sec" id="team">
            <div className="st-h"><h2>Team and access</h2><p>{(team ?? []).length} people · {byRole.map(([r, n]) => `${n} ${LABEL[r]?.[0].toLowerCase() ?? r}${n === 1 ? "" : "s"}`).join(", ")}</p></div>
            <ul className="st-team">
              {(team ?? []).map((p) => (
                <li key={p.id}>
                  <span className="rc-av" aria-hidden="true">{initials(p.full_name)}</span>
                  <div className="st-who"><b>{p.full_name ?? "Invited"}{p.id === me.id ? <span className="new-tag">You</span> : null}</b><span>{p.phone ? `+${p.phone}` : "No phone"} · {p.site_id ? siteName.get(p.site_id) : "All sites"}</span></div>
                  <ActionForm action={changeRole} submit="Save" variant="secondary" className="st-role">
                    <input type="hidden" name="id" value={p.id} />
                    <select name="role" defaultValue={p.role} aria-label="Role">{ROLES.map((r) => <option key={r} value={r}>{LABEL[r]?.[0] ?? r}</option>)}</select>
                    <select name="site_id" defaultValue={p.site_id ?? ""} aria-label="Site"><option value="">All sites</option>{siteOptions}</select>
                  </ActionForm>
                </li>
              ))}
            </ul>
            <details className="st-roles"><summary>What each role can do</summary>
              <dl>{ROLES.map((r) => <div key={r}><dt>{LABEL[r][0]}</dt><dd>{LABEL[r][1]}</dd></div>)}</dl>
            </details>
            <div className="st-sub">
              <h3>Invite someone</h3>
              <ActionForm action={invite} submit="Send invite" className="grid-form">
                <label>Full name<input name="full_name" required /></label>
                <label>Email or phone<input name="contact" required placeholder="name@company.co.ke or 0712 345 678" /></label>
                <label>Role<select name="role" defaultValue="yard_operator">{ROLES.map((r) => <option key={r} value={r}>{LABEL[r][0]}</option>)}</select></label>
                <label>Site<select name="site_id"><option value="">All sites</option>{siteOptions}</select></label>
              </ActionForm>
            </div>
          </section>

          <section className="card st-sec" id="payments">
            <div className="st-h"><h2>Payments to collectors</h2><p>M-Pesa payouts are {org?.payouts_enabled ? <b className="st-on">switched on</b> : <b className="st-off">off until MatXchange activates your B2C shortcode</b>}.</p></div>
            <ActionForm action={saveOrg} submit="Save limit" className="grid-form">
              <input type="hidden" name="org_id" value={me.org_id!} />
              <input type="hidden" name="phone" value={org?.phone ?? ""} /><input type="hidden" name="email" value={org?.email ?? ""} /><input type="hidden" name="kra_pin" value={org?.kra_pin ?? ""} />
              <label>Pay automatically up to (KES)<input name="limit" inputMode="numeric" defaultValue={(org?.payout_auto_limit_cents ?? 0) / 100} /></label>
            </ActionForm>
            <p className="form-note">Receipts up to {kes(org?.payout_auto_limit_cents)} are paid the moment they are posted. Bigger ones wait for finance to approve under Payouts. Accounts you pay from are under <a href="/finance">Wallet</a>.</p>
          </section>

          <section className="card st-sec" id="sites">
            <div className="st-h"><h2>Sites</h2><p>Each yard, hub or plant. Pin them on the map from the <a href="/company">Organization profile</a>.</p></div>
            <ul className="st-list">{(sites ?? []).map((x) => <li key={x.id}><b>{x.name}</b><span>{[x.ward, x.county].filter(Boolean).join(", ") || "No ward set"}</span></li>)}</ul>
            <ActionForm action={addSite} submit="Add site" className="grid-form">
              <input type="hidden" name="org_id" value={me.org_id!} />
              <label>Name<input name="name" required placeholder="e.g. Dandora hub" /></label>
              <label>County<input name="county" /></label>
              <label>Ward<input name="ward" /></label>
            </ActionForm>
          </section>

          <section className="card st-sec" id="scales">
            <div className="st-h"><h2>Scales</h2><p>Two ways to read weights automatically.</p></div>
            <div className="st-two">
              <div><h3>Plugged into the weigh-in computer</h3><p className="form-note">USB or RS-232 scales connect straight from the Weigh-in page with Connect scale (Chrome or Edge). Weights are added when the scale is steady. Nothing to set up here.</p></div>
              <div><h3>Networked scales (bridge)</h3><p className="form-note">For scales that send readings over the internet. Add the scale, then copy its ID and secret into the scale bridge.</p></div>
            </div>
            <ul className="st-list">
              {(scales ?? []).map((x) => (
                <li key={x.id}>
                  <b>{x.name}</b><span>{siteName.get(x.site_id)} · last reading {when(x.last_seen_at)}</span>
                  <span className="st-acts">
                    <ActionForm action={revealSecret} submit="Show secret" variant="secondary"><input type="hidden" name="id" value={x.id} /></ActionForm>
                    <ActionForm action={revealSecret} submit="New secret" variant="danger" confirm="Make a new secret? The bridge stops working until you update it."><input type="hidden" name="id" value={x.id} /><input type="hidden" name="rotate" value="1" /></ActionForm>
                  </span>
                </li>
              ))}
            </ul>
            <ActionForm action={addScale} submit="Add networked scale" className="grid-form">
              <input type="hidden" name="org_id" value={me.org_id!} />
              <label>Name<input name="name" required placeholder="Platform scale 1" /></label>
              <label>Site<select name="site_id" required>{siteOptions}</select></label>
              <label>Capacity (kg) <span className="opt">optional</span><input name="capacity" inputMode="numeric" /></label>
            </ActionForm>
          </section>

          <section className="card st-sec" id="fleet">
            <div className="st-h"><h2>Fleet</h2><p>{org?.has_fleet ? "You run your own vehicles. Fleet, trips, drivers and live tracking are on." : "Turn this on if you run trucks or pickups, to add vehicles and drivers, plan trips and track them."}</p></div>
            <ActionForm action={setFleet} submit={org?.has_fleet ? "We no longer run vehicles" : "Yes, we have vehicles"} variant={org?.has_fleet ? "secondary" : undefined}>
              <input type="hidden" name="org_id" value={me.org_id!} />
              <input type="hidden" name="has_fleet" value={org?.has_fleet ? "false" : "true"} />
            </ActionForm>
          </section>

          <section className="card st-sec" id="more">
            <div className="st-h"><h2>More settings</h2></div>
            <ul className="st-links">
              <li><a href="/org/prices"><b>Buying prices</b><span>What you pay collectors per kilo</span></a></li>
              <li><a href="/profile#notifications"><b>Email notifications</b><span>What each person is emailed about, set by each person</span></a></li>
              <li><a href="/money/invoices"><b>Client invoices</b><span>Bill businesses for collection</span></a></li>
              <li><a href="/audit"><b>Audit log</b><span>Who changed what, and when</span></a></li>
              <li><a href="/profile"><b>Your account</b><span>Password, sign-in and deleting your account</span></a></li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
