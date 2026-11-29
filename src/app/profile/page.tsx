import { revalidatePath } from "next/cache";
import { requireMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";
import AvatarUpload from "./AvatarUpload";
import AccountSecurity from "./AccountSecurity";
import DeleteAccount from "./DeleteAccount";

export const metadata = { title: "My profile" };

const ROLE_LABEL: Record<string, string> = { super_admin: "Platform admin", org_admin: "Organization admin", yard_operator: "Yard operator", finance: "Finance",
  collector: "Collector", buyer: "Recycler", producer: "Producer", auditor: "Auditor", driver: "Driver", regulator: "Regulator", fleet_manager: "Fleet manager" };
type Cat = [string, string, string];
// What each role hears about. Keys match the notification categories the platform sends.
function catsFor(role: string): Cat[] {
  const C: Record<string, Cat> = {
    payouts: ["payouts", "Payments", "Payouts sent, failed or waiting for approval"],
    trips: ["trips", "Trucks and deliveries", "Trucks on the way, arrived and delivered"],
    marketplace: ["marketplace", "Marketplace", "New bids, accepted and declined offers"],
    reports: ["reports", "Waste reports", "Updates on reports you filed"],
    account: ["account", "Account", "Access approvals and important account changes"],
  };
  const pick = (...k: string[]) => k.map((x) => C[x]);
  switch (role) {
    case "collector": return [["payouts", "Money paid to you", "When the yard pays you for a weigh-in, or a payment fails"], C.reports, C.account];
    case "driver": return [["trips", "My trips and vehicle", "New trips, licence and insurance reminders, and replies to what you send your manager"], C.reports, C.account];
    case "fleet_manager": return [["trips", "Fleet", "Trips, driver reports, renewals to check, and documents about to expire"], C.reports, C.account];
    case "finance": return pick("payouts", "marketplace", "account");
    case "buyer": return [["marketplace", "Marketplace", "New lots, accepted and declined bids"], ["trips", "Deliveries to you", "Trucks on the way and arrived at your gate"], ["payouts", "Invoices and payments", "Invoices raised and payments made"], C.account];
    case "producer": return [["reports", "EPR and waste reports", "Credits issued and updates on reports"], C.marketplace, C.account];
    case "regulator": return [["reports", "Waste reports", "New reports in your area and their updates"], ["trips", "Vehicles and licences", "Licences you issued that are about to expire"], C.account];
    default: return pick("payouts", "trips", "marketplace", "reports", "account");
  }
}

async function saveDetails(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const name = String(f.get("full_name") ?? "").trim();
  if (!name) return { error: "Enter your name." };
  const { error } = await db.from("profiles").update({
    full_name: name, title: String(f.get("title") ?? "").trim() || null,
    phone: String(f.get("phone") ?? "").replace(/[^\d+]/g, "") || null, bio: String(f.get("bio") ?? "").trim() || null,
  }).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: "Profile saved" };
}
async function saveNotify(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." };
  const { data: cur } = await db.from("profiles").select("role, notify").eq("id", user.id).single();
  const keys = catsFor(cur?.role ?? "").map(([k]) => k);
  const email = { ...((cur?.notify as { email?: Record<string, boolean> } | null)?.email ?? {}), ...Object.fromEntries(keys.map((k) => [k, f.get(k) === "on"])) };
  const { error } = await db.from("profiles").update({ notify: { ...((cur?.notify as object) ?? {}), email } }).eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/profile");
  return { ok: "Email settings saved" };
}

export default async function Profile() {
  const me = await requireMe();
  const db = await supabaseServer();
  const [{ data: { user } }, { data: p }] = await Promise.all([
    db.auth.getUser(),
    db.from("profiles").select("full_name, phone, title, bio, created_at").eq("id", me.id).single(),
  ]);
  const prefs = me.notify?.email ?? {};
  const providers = [...new Set((user?.identities ?? []).map((i) => i.provider))];

  return (
    <>
      <section className="profile-hero">
        <div className="ph-body">
          <AvatarUpload userId={me.id} url={me.avatar_url} name={me.full_name} />
          <div className="ph-text">
            <h1>{me.full_name ?? "Your profile"}</h1>
            <p>{[me.title, ROLE_LABEL[me.role], me.org_name].filter(Boolean).join(" · ")}</p>
          </div>
          <dl className="ph-facts">
            <div><dt>Email</dt><dd>{me.email ?? "—"}</dd></div>
            <div><dt>Phone</dt><dd>{p?.phone ?? "—"}</dd></div>
            <div><dt>Member since</dt><dd>{when(p?.created_at).split(",")[0]}</dd></div>
            <div><dt>Signs in with</dt><dd>{providers.length ? providers.map((x) => x === "email" ? "Email" : x === "google" ? "Google" : x === "phone" ? "Phone" : x).join(", ") : "Email"}</dd></div>
          </dl>
        </div>
      </section>

      <div className="split even">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Personal details</h2>
          <ActionForm action={saveDetails} submit="Save profile" className="grid-form">
            <label>Full name<input name="full_name" defaultValue={p?.full_name ?? me.full_name ?? ""} required autoComplete="name" /></label>
            <label>Job title<input name="title" defaultValue={p?.title ?? ""} placeholder="e.g. Yard manager" /></label>
            <label>Phone<input name="phone" type="tel" defaultValue={p?.phone ?? ""} placeholder="0712 345 678" autoComplete="tel" /></label>
            <label className="wide">About you<textarea name="bio" rows={3} maxLength={400} defaultValue={p?.bio ?? ""} placeholder="A line about what you do. Shown to people in your organization." /></label>
          </ActionForm>
        </section>
        <AccountSecurity email={me.email} />
      </div>

      <section className="card" id="notifications">
        <h2 style={{ marginTop: 0 }}>Email notifications</h2>
        <p className="muted" style={{ marginTop: 0 }}>Everything also appears under the bell at the top of the page. Choose what we email you.</p>
        <ActionForm action={saveNotify} submit="Save email settings" className="notify-form">
          <div className="toggles">
            {catsFor(me.role).map(([k, label, hint]) => (
              <label key={k} className="ck-row">
                <div><b>{label}</b><span>{hint}</span></div>
                <input type="checkbox" role="switch" className="ck-switch" name={k} defaultChecked={prefs[k] !== false} />
              </label>
            ))}
          </div>
        </ActionForm>
      </section>

      <section className="card subtle">
        <h2 style={{ marginTop: 0 }}>Your data</h2>
        <p style={{ margin: 0 }}>You can ask for a copy of your data at any time. <a href={`mailto:hello@matxchange.co.ke?subject=${encodeURIComponent("Data request")}&body=${encodeURIComponent(`Account: ${me.email ?? me.id}`)}`}>Email a data request</a>. Records the law requires us to keep, such as payment receipts, stay for 7 years. See our <a href="/privacy">Privacy Policy</a>.</p>
      </section>

      <DeleteAccount />
    </>
  );
}
