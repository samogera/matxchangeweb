"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type A = { id: number; table_name: string; action: string; new_row: Record<string, unknown> | null; old_row: Record<string, unknown> | null; at: string };

const kes = (c: unknown) => `KES ${Math.round(Number(c ?? 0) / 100).toLocaleString("en-KE")}`;
const kgs = (v: unknown) => `${Number(v ?? 0).toLocaleString("en-KE", { maximumFractionDigits: 1 })} kg`;

/** Turns an audit row into a sentence a person can read, or null to hide noise. */
function describe(a: A): { icon: string; tone: string; text: string } | null {
  const n = a.new_row ?? {}, o = a.old_row ?? {};
  const changed = (k: string) => a.action === "UPDATE" && n[k] !== o[k];
  switch (a.table_name) {
    case "collections": return a.action === "INSERT" ? { icon: "⚖", tone: "green", text: `Weigh-in ${n.receipt_no ?? ""}: ${kgs(n.total_kg)} for ${kes(n.total_cents)}` }
      : changed("status") && n.status === "reversed" ? { icon: "↺", tone: "red", text: `Receipt ${n.receipt_no} reversed` } : null;
    case "payouts": return a.action === "INSERT" ? { icon: "◷", tone: "amber", text: `Payout of ${kes(n.amount_cents)} ${n.status === "pending_approval" ? "waiting for approval" : "queued"}` }
      : changed("status") ? { icon: n.status === "paid" ? "✓" : n.status === "failed" ? "!" : "→", tone: n.status === "paid" ? "green" : n.status === "failed" ? "red" : "amber",
        text: `Payout ${kes(n.amount_cents)} ${String(n.status).replace("_", " ")}${n.mpesa_receipt ? ` · ${n.mpesa_receipt}` : ""}` } : null;
    case "trips": return a.action === "INSERT" ? { icon: "▸", tone: "blue", text: `Trip ${n.code} planned to ${n.destination_name}` }
      : changed("status") ? { icon: "▸", tone: "blue", text: `Trip ${n.code} ${String(n.status).replace("_", " ")} · ${kgs(n.load_kg)}` } : null;
    case "pickups": return a.action === "INSERT" ? { icon: "♻", tone: "green", text: `Collector logged ${kgs(n.est_kg)} of ${n.material_text ?? "material"}${n.location_name ? ` at ${n.location_name}` : ""}` } : null;
    case "waste_reports": return a.action === "INSERT" ? { icon: "⚑", tone: "red", text: `New waste report ${n.ref}${n.county ? ` in ${n.county}` : ""}` }
      : changed("status") ? { icon: "⚑", tone: "amber", text: `Report ${n.ref} ${String(n.status).replace("_", " ")}` } : null;
    case "sales_orders": return a.action === "INSERT" ? { icon: "₿", tone: "blue", text: `Sale ${n.order_no ?? ""} confirmed` } : changed("status") ? { icon: "₿", tone: "blue", text: `Sale ${n.order_no ?? ""} ${n.status}` } : null;
    case "epr_certificates": return a.action === "INSERT" ? { icon: "★", tone: "amber", text: `EPR certificate issued` } : null;
    case "carbon_issuances": return { icon: "☁", tone: "green", text: `Carbon issuance ${a.action === "INSERT" ? "prepared" : String(n.status)}: ${n.tco2e} tCO₂e` };
    case "collectors": return a.action === "INSERT" ? { icon: "+", tone: "green", text: `New collector registered: ${n.full_name}` } : null;
    case "profiles": return a.action === "INSERT" ? { icon: "+", tone: "blue", text: `New account: ${n.full_name ?? "someone"} signed up` }
      : changed("role") ? { icon: "◆", tone: "amber", text: `${n.full_name ?? "Someone"} is now ${String(n.role).replace("_", " ")}` } : null;
    case "batches": return changed("status") ? { icon: "▤", tone: "blue", text: `Batch ${n.code ?? ""} ${n.status}` } : null;
    default: return null;
  }
}
const ago = (iso: string) => { const s = (Date.now() - Date.parse(iso)) / 1000; return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };

export default function LiveFeed({ title = "Live activity" }: { title?: string }) {
  const [rows, setRows] = useState<A[]>([]);
  const [live, setLive] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const db = supabaseBrowser();
    db.from("audit_log").select("id, table_name, action, new_row, old_row, at").order("id", { ascending: false }).limit(60)
      .then(({ data }) => setRows(((data ?? []) as A[])));
    const ch = db.channel("admin-live").on("postgres_changes", { event: "INSERT", schema: "public", table: "audit_log" }, (p) => setRows((r) => [p.new as A, ...r].slice(0, 80)))
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => { db.removeChannel(ch); clearInterval(t); };
  }, []);
  const items = rows.map((r) => ({ r, d: describe(r) })).filter((x) => x.d).slice(0, 14);
  return (
    <section className="card livefeed">
      <div className="card-head"><h2>{title}</h2><span className="spacer" /><span className={`live-dot ${live ? "on" : ""}`}>{live ? "Live" : "Connecting"}</span></div>
      <ol>
        {items.map(({ r, d }) => (
          <li key={r.id} className="lf-in">
            <span className={`lf-ic ${d!.tone}`} aria-hidden="true">{d!.icon}</span>
            <span className="lf-t">{d!.text}</span>
            <time dateTime={r.at}>{ago(r.at)}</time>
          </li>
        ))}
        {!items.length && <li className="muted" style={{ display: "block" }}>Waiting for activity. Weigh-ins, payouts, trucks and pickups appear here the moment they happen.</li>}
      </ol>
    </section>
  );
}
