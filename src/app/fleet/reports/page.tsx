import { revalidatePath } from "next/cache";
import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { when } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Driver reports" };

const KIND: Record<string, string> = { mechanical: "Mechanical", tyres: "Tyres", breakdown: "Breakdown", accident: "Accident", fuel: "Fuel", insurance: "Insurance", other: "Other",
  inspection: "Inspection", county_license: "County licence", nema_license: "NEMA licence", driver_licence: "Driving licence", psv_badge: "PSV badge" };
const STATE: Record<string, string> = { open: "New", seen: "Seen", accepted: "Accepted", rejected: "Sent back", resolved: "Sorted" };

async function handle(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const action = String(f.get("action"));
  const { error } = await db.rpc("handle_driver_report", { p_id: String(f.get("id")), p_action: action, p_note: String(f.get("note") ?? "").trim() || null });
  if (error) return { error: error.message };
  revalidatePath("/fleet/reports"); revalidatePath("/fleet");
  return { ok: action === "accepted" ? "Accepted. The records are updated and the driver is told." : action === "rejected" ? "Sent back to the driver." : action === "resolved" ? "Marked sorted. The driver is told." : "Marked as seen" };
}

type R = { id: string; type: string; kind: string; urgency: string; description: string | null; number: string | null; expires_on: string | null; file_path: string | null; status: string; manager_note: string | null; created_at: string;
  vehicles: { id: string; reg_no: string } | null; profiles: { full_name: string | null; phone: string | null } | null };

export default async function DriverReports({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const me = await requirePortal("/fleet");
  const { s = "open" } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("driver_reports")
    .select("id, type, kind, urgency, description, number, expires_on, file_path, status, manager_note, created_at, driver_user_id, vehicles(id, reg_no)")
    .eq("org_id", me.org_id!).order("created_at", { ascending: false }).limit(200);
  const raw = (data ?? []) as unknown as (Omit<R, "profiles"> & { driver_user_id: string | null })[];
  const ids = [...new Set(raw.map((r) => r.driver_user_id).filter(Boolean))] as string[];
  const { data: ps } = ids.length ? await db.from("profiles").select("id, full_name, phone").in("id", ids) : { data: [] };
  type P = { id: string; full_name: string | null; phone: string | null };
  const pm = new Map<string, P>(((ps ?? []) as P[]).map((p) => [p.id, p]));
  const all: R[] = raw.map((r) => ({ ...r, profiles: r.driver_user_id ? pm.get(r.driver_user_id) ?? null : null }));
  const open = all.filter((r) => r.status === "open" || r.status === "seen");
  const list = s === "open" ? open : all.filter((r) => !["open", "seen"].includes(r.status));
  const paths = list.map((r) => r.file_path).filter(Boolean) as string[];
  const { data: signed } = paths.length ? await db.storage.from("vehicle-docs").createSignedUrls(paths, 3600) : { data: [] };
  const url = new Map((signed ?? []).map((x) => [x.path, x.signedUrl] as const));
  const isMgr = ["org_admin", "fleet_manager", "super_admin"].includes(me.role);

  return (
    <>
      <div className="crumbs"><Link href="/fleet">Fleet</Link><span>›</span><span>Driver reports</span></div>
      <header className="page-head">
        <div className="titles"><h1>Driver reports</h1><p>Problems drivers raise on the road and renewed documents waiting for you to check.</p></div>
      </header>
      <nav className="seg" aria-label="Filter">
        <Link href="/fleet/reports" aria-current={s === "open" ? "page" : undefined}>To handle <b>{open.length}</b></Link>
        <Link href="/fleet/reports?s=done" aria-current={s !== "open" ? "page" : undefined}>Handled</Link>
      </nav>
      <div className="drp">
        {list.map((r) => (
          <article key={r.id} className={`card drp-item ${r.urgency === "urgent" && r.type === "issue" ? "urgent" : ""}`}>
            <header>
              <span className={`drp-k ${r.type}`}>{r.type === "renewal" ? "Renewal" : KIND[r.kind]}</span>
              <b>{r.type === "renewal" ? `New ${KIND[r.kind]?.toLowerCase()}` : r.urgency === "urgent" ? "Urgent" : r.urgency === "low" ? "When there's time" : "Needs attention"}</b>
              <span className="spacer" />
              <span className={`dv-st ${r.status}`}>{STATE[r.status]}</span>
            </header>
            <p className="drp-who">{r.profiles?.full_name ?? "Driver"}{r.vehicles ? <> · <Link href={`/fleet/vehicles/${r.vehicles.id}`}>{r.vehicles.reg_no}</Link></> : null} · {when(r.created_at)}{r.profiles?.phone ? <> · <a href={`tel:+${r.profiles.phone}`}>Call</a></> : null}</p>
            {r.description && <p className="drp-text">{r.description}</p>}
            {r.type === "renewal" && <p className="drp-text">{r.number ? `Number ${r.number}. ` : ""}{r.expires_on ? `Valid to ${new Date(r.expires_on).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}.` : ""}</p>}
            {r.file_path && url.get(r.file_path) && <a className="btn secondary sm" href={url.get(r.file_path) ?? undefined} target="_blank" rel="noreferrer">{r.type === "renewal" ? "View the document" : "View the photo"}</a>}
            {r.manager_note && <p className="dv-note">Your note: {r.manager_note}</p>}
            {isMgr && ["open", "seen"].includes(r.status) && (
              <div className="drp-actions">
                {r.type === "renewal" ? (
                  <>
                    <ActionForm action={handle} submit="Accept and update records"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="accepted" /></ActionForm>
                    <ActionForm action={handle} submit="Send back" variant="secondary"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="rejected" /><input name="note" placeholder="Why, e.g. photo is blurry" aria-label="Reason" /></ActionForm>
                  </>
                ) : (
                  <>
                    <ActionForm action={handle} submit="Mark sorted"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="resolved" /><input name="note" placeholder="Reply to the driver (optional)" aria-label="Reply" /></ActionForm>
                    {r.status === "open" && <ActionForm action={handle} submit="I've seen it" variant="secondary"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="action" value="seen" /></ActionForm>}
                  </>
                )}
              </div>
            )}
          </article>
        ))}
        {!list.length && <div className="card empty">{s === "open" ? "Nothing waiting. Problems and renewals drivers send show up here." : "Nothing handled yet."}</div>}
      </div>
    </>
  );
}
