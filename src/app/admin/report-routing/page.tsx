import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";
import { COUNTIES_AZ } from "@/lib/counties";

const TYPES = ["Plastics", "Paper & cardboard", "Metals", "Glass", "E-waste", "Organics", "Textiles", "Rubble", "Mixed"];

async function addRoute(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const types = f.getAll("types").map(String).filter(Boolean);
  const counties = f.getAll("county").map(String).filter(Boolean);
  if (!counties.length) return { error: "Pick at least one county." };
  const org = String(f.get("org") ?? "");
  if (!org) return { error: "Pick who handles the reports." };
  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.from("report_routes").insert(counties.map((county) => ({
    county, org_id: org, waste_types: types.length ? types : null, note: String(f.get("note") ?? "") || null, created_by: user?.id,
  })));
  if (error) return { error: error.message };
  // Send any waiting reports from these counties to the new handler.
  const { data: waiting } = await db.from("waste_reports").select("id").is("assigned_org_id", null).in("county", counties).neq("status", "closed");
  for (const w of waiting ?? []) await db.rpc("move_report", { p_report: w.id, p_status: "submitted", p_note: "Sent to the county handler", p_assign: org });
  revalidatePath("/admin/report-routing");
  return { ok: `Saved. ${waiting?.length ? `${waiting.length} waiting report${waiting.length === 1 ? "" : "s"} sent on.` : "New reports will go there automatically."}` };
}

async function toggleRoute(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("report_routes").update({ active: f.get("active") === "true" }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/admin/report-routing");
  return { ok: "Updated" };
}

async function removeRoute(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("report_routes").delete().eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/admin/report-routing");
  return { ok: "Removed" };
}

type Route = { id: string; county: string; waste_types: string[] | null; note: string | null; active: boolean; organizations: { name: string; kind: string } | null };

export default async function ReportRouting() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const [{ data: routes }, { data: orgs }, { data: unassigned }] = await Promise.all([
    db.from("report_routes").select("id, county, waste_types, note, active, organizations(name, kind)").order("county"),
    db.from("organizations").select("id, name, kind").not("is_demo", "is", true).neq("kind", "platform").order("name"),
    db.from("waste_reports").select("county").is("assigned_org_id", null).neq("status", "closed"),
  ]);
  const rs = (routes ?? []) as unknown as Route[];
  const covered = new Set(rs.filter((r) => r.active).map((r) => r.county));
  const waiting = new Map<string, number>();
  for (const u of unassigned ?? []) waiting.set(u.county ?? "Unknown", (waiting.get(u.county ?? "Unknown") ?? 0) + 1);

  return (
    <>
      <h1>Who handles waste reports</h1>
      <p className="muted" style={{ maxWidth: 680 }}>
        Waste reports go straight to the county government or the company or NGO you name here, by county. They get a notification,
        update the report, and the reporter is told. MatXchange only steps in when a county has nobody set up.
        To add a handler, first create them as an organization (kind &ldquo;County government&rdquo; for a county, any kind for a contractor) and invite their staff.
      </p>

      {waiting.size > 0 && (
        <div className="card" role="status">
          <b>Waiting for a handler:</b>{" "}
          {[...waiting.entries()].map(([c, n]) => `${c} (${n})`).join(", ")}
        </div>
      )}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Add a handler</h2>
        <ActionForm action={addRoute} submit="Save handler" className="stack">
          <label>Who handles the reports
            <select name="org" required defaultValue="">
              <option value="" disabled>Choose an organization</option>
              {(orgs ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}{o.kind === "county" ? " (county)" : ""}</option>)}
            </select>
          </label>
          <fieldset><legend>Counties they cover</legend>
            <div className="chk-grid">
              {COUNTIES_AZ.map((c) => (
                <label key={c} className="chk"><input type="checkbox" name="county" value={c} />{c}{covered.has(c) ? " ✓" : ""}</label>
              ))}
            </div>
          </fieldset>
          <fieldset><legend>Kinds of waste (leave all unticked for every kind)</legend>
            <div className="chk-grid">
              {TYPES.map((t) => <label key={t} className="chk"><input type="checkbox" name="types" value={t} />{t}</label>)}
            </div>
          </fieldset>
          <label>Note (optional)<input name="note" placeholder="e.g. Contracted by Nairobi City County for Dandora and Kasarani" /></label>
        </ActionForm>
        <p className="muted" style={{ marginBottom: 0 }}>✓ marks counties that already have a handler. If two handlers cover the same county, the one for that specific kind of waste wins, then the oldest.</p>
      </div>

      <div className="card scroll">
        <table>
          <thead><tr><th>County</th><th>Handled by</th><th>Waste</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rs.length === 0 && <tr><td colSpan={5} className="muted">No handlers yet. Reports come to MatXchange admins until you add one.</td></tr>}
            {rs.map((r) => (
              <tr key={r.id}>
                <td>{r.county}</td>
                <td>{r.organizations?.name}{r.note ? <div className="cell-sub">{r.note}</div> : null}</td>
                <td>{r.waste_types?.join(", ") ?? "All"}</td>
                <td>{r.active ? "Active" : "Paused"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <ActionForm action={toggleRoute} submit={r.active ? "Pause" : "Resume"} variant="secondary"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(!r.active)} /></ActionForm>
                  <ActionForm action={removeRoute} submit="Remove" variant="danger"><input type="hidden" name="id" value={r.id} /></ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
