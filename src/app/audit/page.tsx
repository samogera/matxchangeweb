import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kg, when } from "@/lib/format";
import Status from "@/components/Status";

// Read-only: trace a batch back to every receipt, and browse the append-only audit log.
export default async function Audit({ searchParams }: { searchParams: Promise<{ batch?: string; table?: string }> }) {
  const me = await requirePortal("/audit");
  const { batch, table } = await searchParams;
  const db = await supabaseServer();

  let log = db.from("audit_log").select("id, table_name, action, actor, at, new_row, old_row").order("at", { ascending: false }).limit(100);
  if (me.role !== "super_admin") log = log.eq("org_id", me.org_id!);
  if (table) log = log.eq("table_name", table);
  const { data: entries } = await log;

  let trace = null;
  if (batch) {
    const { data: b } = await db.from("batches")
      .select("id, code, status, weight_kg, verified_kg, verified_at, evidence_hash, materials(name)")
      .eq("code", batch.trim()).maybeSingle();
    if (b) {
      const { data: lines } = await db.from("collection_lines")
        .select("weight_kg, manual, amount_cents, collections(receipt_no, posted_at, status, collectors(full_name))")
        .eq("batch_id", b.id);
      trace = { b, lines: lines ?? [] };
    }
  }

  return (
    <>
      <h1>Audit</h1>
      <h2>Trace a batch</h2>
      <form className="inline">
        <input name="batch" defaultValue={batch} placeholder="Batch code, e.g. B-PET-2611-00001" style={{ minWidth: 280 }} />
        <button>Trace</button>
      </form>
      {batch && !trace && <p className="msg err">No batch with that code that you can see.</p>}
      {trace && (
        <div className="card scroll" style={{ marginTop: "1rem" }}>
          <p>
            <b>{trace.b.code}</b> · {(trace.b.materials as unknown as { name: string })?.name} · {kg(trace.b.weight_kg)} in ·{" "}
            <Status s={trace.b.status} /> {trace.b.verified_at && <>· {kg(trace.b.verified_kg)} verified {day(trace.b.verified_at)}</>}
          </p>
          {trace.b.evidence_hash && <p className="muted" style={{ fontFamily: "monospace", fontSize: ".75rem" }}>hash {trace.b.evidence_hash}</p>}
          <table>
            <thead><tr><th>Receipt</th><th>Weighed</th><th>Collector</th><th className="num">kg</th><th>Source</th></tr></thead>
            <tbody>
              {trace.lines.map((l, i) => {
                const c = l.collections as unknown as { receipt_no: string; posted_at: string; status: string; collectors: { full_name: string } };
                return (
                  <tr key={i}>
                    <td>{c.receipt_no} {c.status === "reversed" && <Status s="reversed" />}</td>
                    <td>{when(c.posted_at)}</td><td>{c.collectors.full_name}</td>
                    <td className="num">{kg(l.weight_kg)}</td>
                    <td>{l.manual ? <span className="pill warn">manual</span> : <span className="pill good">scale</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2>Audit log</h2>
      <form className="inline" style={{ marginBottom: ".75rem" }}>
        <select name="table" defaultValue={table ?? ""}>
          <option value="">All tables</option>
          {["collections", "payouts", "stock_movements", "batches", "sales_orders", "invoices", "epr_credits", "price_list_items", "collectors", "profiles"]
            .map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className="secondary">Filter</button>
      </form>
      <div className="card scroll">
        <table>
          <thead><tr><th>When</th><th>Table</th><th>Action</th><th>By</th><th>Change</th></tr></thead>
          <tbody>
            {(entries ?? []).map((e) => (
              <tr key={e.id}>
                <td>{when(e.at)}</td><td>{e.table_name}</td><td>{e.action}</td>
                <td className="muted" style={{ fontFamily: "monospace", fontSize: ".75rem" }}>{e.actor?.slice(0, 8) ?? "system"}</td>
                <td className="muted" style={{ fontSize: ".78rem" }}>{summarise(e.old_row, e.new_row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function summarise(oldRow: Record<string, unknown> | null, newRow: Record<string, unknown> | null) {
  if (!oldRow || !newRow) {
    const r = newRow ?? oldRow ?? {};
    return ["receipt_no", "code", "order_no", "invoice_no", "status", "amount_cents", "qty_kg"]
      .filter((k) => r[k] != null).map((k) => `${k}=${r[k]}`).join(" ");
  }
  return Object.keys(newRow)
    .filter((k) => k !== "updated_at" && JSON.stringify(oldRow[k]) !== JSON.stringify(newRow[k]))
    .map((k) => `${k}: ${oldRow[k] ?? "∅"} → ${newRow[k] ?? "∅"}`).join("; ");
}
