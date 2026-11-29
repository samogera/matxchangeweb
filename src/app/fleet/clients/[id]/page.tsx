import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg } from "@/lib/format";
import ActionForm from "@/components/ActionForm";
import LiveMap from "@/components/LiveMap";
import PlaceIcon from "@/components/PlaceIcon";
import { ClientFields, DAYS, KINDS, PERIOD, monthlyFee, type C } from "../fields";
import { removeClient, saveClient } from "../actions";

export const metadata = { title: "Business" };

export default async function Client({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePortal("/fleet");
  const { id } = await params;
  const db = await supabaseServer();
  const [{ data }, { data: invs }] = await Promise.all([
    db.from("pickup_clients").select("*").eq("id", id).maybeSingle(),
    db.from("client_invoices").select("id, number, issued_on, due_on, status, total_cents").eq("client_id", id).order("issued_on", { ascending: false }),
  ]);
  if (!data) return notFound();
  const c = data as C;
  const canEdit = ["org_admin", "fleet_manager", "yard_operator"].includes(me.role);
  const months = Math.max(1, Math.round((Date.now() - Date.parse(c.created_at)) / (30.4 * 864e5)));
  const list = (invs ?? []) as { id: string; number: string; issued_on: string; due_on: string | null; status: string; total_cents: number }[];
  const paid = list.filter((i) => i.status === "paid").reduce((a, i) => a + Number(i.total_cents), 0);
  const owed = list.filter((i) => i.status === "sent").reduce((a, i) => a + Number(i.total_cents), 0);
  const kindLabel = KINDS.find(([v]) => v === c.kind)?.[1] ?? c.kind;
  const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—");

  return (
    <>
      <div className="crumbs"><Link href="/fleet">Fleet</Link><span>›</span><Link href="/fleet/clients">Businesses</Link><span>›</span><span>{c.name}</span></div>
      <header className="bzd-head">
        <span className={`bz-ico big k-${c.kind}`}><PlaceIcon kind={c.kind} /></span>
        <div><h1>{c.name}</h1><p className="muted">{kindLabel}{[c.address, c.ward].filter(Boolean).length ? ` · ${[c.address, c.ward].filter(Boolean).join(", ")}` : ""}</p></div>
        <span className="spacer" />
        <div className="bzd-actions">
          {c.contact_phone && <a className="btn secondary" href={`tel:+${c.contact_phone}`}>Call</a>}
          {c.lat != null && <a className="btn secondary" href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`} target="_blank" rel="noreferrer">Directions</a>}
          <Link className="btn" href={`/money/invoices/new?client=${c.id}`}>Create invoice</Link>
        </div>
      </header>

      <div className="mo-kpis">
        <div className="mo-kpi"><span>Fee</span><b>{c.fee_cents ? kes(c.fee_cents) : "Free"}</b><em>{c.fee_cents ? PERIOD[c.fee_period] : "no charge for pickup"}</em></div>
        <div className="mo-kpi"><span>Expected so far</span><b>{kes(Math.round(monthlyFee(c) * months))}</b><em>about {months} month{months === 1 ? "" : "s"} as a client</em></div>
        <div className="mo-kpi"><span>Paid on invoices</span><b>{kes(paid)}</b><em>{list.filter((i) => i.status === "paid").length} paid</em></div>
        <div className="mo-kpi"><span>Waiting to be paid</span><b>{kes(owed)}</b><em>{list.filter((i) => i.status === "sent").length} open invoices</em></div>
      </div>

      <div className="bzd-grid">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Pickups</h2>
          <div className="bz-days big">{DAYS.map((x) => <i key={x} className={c.pickup_days.includes(x) ? "on" : undefined}>{x}</i>)}</div>
          <dl className="bzd-dl">
            <div><dt>Usual load</dt><dd>{c.est_kg_per_pickup ? kg(c.est_kg_per_pickup) : "—"}</dd></div>
            <div><dt>A week</dt><dd>{c.est_kg_per_pickup ? kg(Number(c.est_kg_per_pickup) * c.pickup_days.length) : "—"}</dd></div>
            <div><dt>They give</dt><dd>{c.waste_types.join(", ") || "—"}</dd></div>
            <div><dt>Contact</dt><dd>{c.contact_name ?? "—"}{c.contact_phone ? ` · +${c.contact_phone}` : ""}{c.email ? ` · ${c.email}` : ""}</dd></div>
            {c.notes && <div><dt>For drivers</dt><dd>{c.notes}</dd></div>}
          </dl>
          <Link className="btn secondary sm" href="/fleet/trips?s=planned#new">Plan a pickup</Link>
        </section>
        <section className="card" style={{ padding: 0, overflow: "hidden" }}>
          {c.lat != null ? <LiveMap places={[{ lat: Number(c.lat), lng: Number(c.lng), label: c.name, kind: "site" }]} height={320} live={false} /> : <p className="empty">No location pinned. Edit the business to add it.</p>}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h2>Invoices</h2><span className="spacer" /><Link href={`/money/invoices/new?client=${c.id}`}>New invoice</Link></div>
        <ul className="bzd-inv">
          {list.map((i) => (
            <li key={i.id}><Link href={`/money/invoices/${i.id}`}><b>{i.number}</b><span>{d(i.issued_on)}{i.due_on ? ` · due ${d(i.due_on)}` : ""}</span><span className={`ci-st ${i.status}`}>{i.status === "sent" ? "Unpaid" : i.status[0].toUpperCase() + i.status.slice(1)}</span><b>{kes(i.total_cents)}</b></Link></li>
          ))}
          {!list.length && <li className="muted">No invoices yet.</li>}
        </ul>
      </section>

      {canEdit && (
        <details className="card">
          <summary><b>Edit details</b></summary>
          <ActionForm action={saveClient} submit="Save" className="grid-form" ><input type="hidden" name="id" value={c.id} /><ClientFields c={c} /></ActionForm>
          <ActionForm action={removeClient} submit="Remove business" variant="danger" confirm={`Remove ${c.name}?`}><input type="hidden" name="id" value={c.id} /></ActionForm>
        </details>
      )}
    </>
  );
}
