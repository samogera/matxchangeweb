import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import type { ActionState } from "@/lib/actions";

export const metadata = { title: "Suppliers" };

const KINDS: [string, string][] = [["garage", "Garage"], ["parts", "Spare parts"], ["tyres", "Tyres"], ["fuel", "Fuel station"], ["insurer", "Insurer"], ["inspection", "Inspection centre"], ["transport", "Transport"], ["utilities", "Utilities"], ["other", "Other"]];
const KIND = Object.fromEntries(KINDS);

async function saveSupplier(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const name = String(f.get("name") ?? "").trim();
  if (!name) return { error: "Enter the supplier's name." };
  const row = { name, kind: String(f.get("kind") || "other"), contact_name: f.get("contact_name") || null, phone: f.get("phone") || null, email: f.get("email") || null, location: f.get("location") || null, kra_pin: f.get("kra_pin") || null, notes: f.get("notes") || null };
  const id = String(f.get("id") ?? "");
  const { error } = id ? await db.from("vendors").update(row).eq("id", id) : await db.from("vendors").insert({ ...row, org_id: f.get("org_id") });
  if (error) return { error: error.message };
  revalidatePath("/money/suppliers");
  return { ok: id ? "Supplier updated" : "Supplier added" };
}

async function archiveSupplier(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("vendors").update({ active: false }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/money/suppliers");
  return { ok: "Removed. Past costs keep their supplier name." };
}

type V = { id: string; name: string; kind: string; contact_name: string | null; phone: string | null; email: string | null; location: string | null; kra_pin: string | null; notes: string | null };

function Fields({ v }: { v?: V }) {
  return (
    <>
      <label>Name<input name="name" defaultValue={v?.name} required /></label>
      <label>What they supply<select name="kind" defaultValue={v?.kind ?? "garage"}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <label>Contact person<input name="contact_name" defaultValue={v?.contact_name ?? ""} /></label>
      <label>Phone<input name="phone" inputMode="tel" defaultValue={v?.phone ?? ""} placeholder="0722 000 000" /></label>
      <label>Email<input type="email" name="email" defaultValue={v?.email ?? ""} /></label>
      <label>Location<input name="location" defaultValue={v?.location ?? ""} placeholder="e.g. Industrial Area" /></label>
      <label>KRA PIN <span className="opt">optional</span><input name="kra_pin" defaultValue={v?.kra_pin ?? ""} /></label>
      <label>Notes<input name="notes" defaultValue={v?.notes ?? ""} placeholder="Terms, account number, opening hours" /></label>
    </>
  );
}

/** Everyone the organization buys from, with what was spent at each, pulled from maintenance, fuel and bills. */
export default async function Suppliers() {
  const me = await requirePortal("/money");
  const db = await supabaseServer();
  const year = new Date(Date.now() - 365 * 864e5).toISOString();
  const [{ data: vs }, { data: maint }, { data: fuel }, { data: bills }] = await Promise.all([
    db.from("vendors").select("id, name, kind, contact_name, phone, email, location, kra_pin, notes").eq("org_id", me.org_id!).eq("active", true).order("name"),
    db.from("vehicle_maintenance").select("vendor_id, cost_cents, done_on, description, vehicles(plate)").eq("org_id", me.org_id!).eq("status", "done").gte("done_on", year.slice(0, 10)).order("done_on", { ascending: false }).limit(5000),
    db.from("fuel_logs").select("station, cost_cents").eq("org_id", me.org_id!).gte("filled_at", year).limit(5000),
    db.from("money_entries").select("counterparty, amount_cents").eq("org_id", me.org_id!).eq("direction", "out").eq("status", "paid").gte("created_at", year).limit(5000),
  ]);
  const vendors = (vs ?? []) as V[];
  const norm = (s: string | null) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const spend = new Map<string, { cents: number; jobs: number; last: string | null; lastWhat: string | null }>();
  for (const v of vendors) spend.set(v.id, { cents: 0, jobs: 0, last: null, lastWhat: null });
  type MRow = { vendor_id: string | null; cost_cents: number; done_on: string; description: string; vehicles: { plate: string } | null };
  for (const m of (maint ?? []) as unknown as MRow[]) {
    const s = m.vendor_id ? spend.get(m.vendor_id) : undefined;
    if (!s) continue;
    s.cents += Number(m.cost_cents); s.jobs++;
    if (!s.last) { s.last = m.done_on; s.lastWhat = `${m.vehicles?.plate ? m.vehicles.plate + ", " : ""}${m.description}`; }
  }
  const byName = new Map(vendors.map((v) => [norm(v.name), v.id]));
  const match = (who: string | null) => { const n = norm(who); if (!n) return undefined; for (const [k, id] of byName) if (k && (n.includes(k) || k.includes(n))) return id; return undefined; };
  for (const f of (fuel ?? []) as { station: string | null; cost_cents: number }[]) { const id = match(f.station); if (id) { const s = spend.get(id)!; s.cents += Number(f.cost_cents); s.jobs++; } }
  for (const b of (bills ?? []) as { counterparty: string | null; amount_cents: number }[]) { const id = match(b.counterparty); if (id) { const s = spend.get(id)!; s.cents += Number(b.amount_cents); s.jobs++; } }
  const total = [...spend.values()].reduce((a, s) => a + s.cents, 0);
  const sorted = [...vendors].sort((a, b) => spend.get(b.id)!.cents - spend.get(a.id)!.cents);
  const top = sorted[0];

  return (
    <>
      <header className="page-head">
        <div className="titles"><h1>Suppliers</h1><p className="muted">The garages, parts shops, fuel stations and others you buy from, and what you spent at each in the last 12 months.</p></div>
      </header>
      <section className="mt-sum" style={{ marginBottom: "1rem" }}>
        <div><span>Spent with suppliers, 12 months</span><b>{kes(total)}</b></div>
        <div><span>Suppliers</span><b>{vendors.length}</b></div>
        <div><span>Biggest supplier</span><b>{top && spend.get(top.id)!.cents ? top.name : "—"}</b>{top && spend.get(top.id)!.cents > 0 && <em>{kes(spend.get(top.id)!.cents)}, {total ? Math.round((spend.get(top.id)!.cents / total) * 100) : 0}% of the total</em>}</div>
      </section>

      <section className="card">
        <div className="card-head"><h2>All suppliers</h2></div>
        <ul className="sup-list">
          {sorted.map((v) => {
            const s = spend.get(v.id)!;
            return (
              <li key={v.id}>
                <div className="sup-main">
                  <b>{v.name}</b>
                  <span className="cell-sub">{KIND[v.kind] ?? v.kind}{v.location ? `, ${v.location}` : ""}{v.contact_name ? ` · ${v.contact_name}` : ""}</span>
                  {s.lastWhat && <span className="cell-sub">Last job {new Date(s.last!).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}: {s.lastWhat}</span>}
                </div>
                <div className="sup-contact">
                  {v.phone && <a href={`tel:${v.phone}`}>{v.phone}</a>}
                  {v.email && <a href={`mailto:${v.email}`}>{v.email}</a>}
                </div>
                <div className="sup-spend">
                  <b>{kes(s.cents)}</b><span className="cell-sub">{s.jobs} {s.jobs === 1 ? "purchase" : "purchases"}</span>
                  <i style={{ width: `${total ? Math.max(2, (s.cents / total) * 100) : 0}%` }} />
                </div>
                <details className="sup-edit">
                  <summary>Edit</summary>
                  <ActionForm action={saveSupplier} submit="Save changes" className="grid-form">
                    <input type="hidden" name="id" value={v.id} />
                    <Fields v={v} />
                  </ActionForm>
                  <ActionForm action={archiveSupplier} submit="Remove supplier" variant="danger">
                    <input type="hidden" name="id" value={v.id} />
                  </ActionForm>
                </details>
              </li>
            );
          })}
          {!vendors.length && <li className="muted">No suppliers yet. Add the garages and shops you use, or add one while logging a service on a vehicle.</li>}
        </ul>
      </section>

      <section className="card">
        <div className="card-head"><h2>Add a supplier</h2></div>
        <ActionForm action={saveSupplier} submit="Add supplier" className="grid-form">
          <input type="hidden" name="org_id" value={me.org_id!} />
          <Fields />
        </ActionForm>
      </section>
    </>
  );
}
