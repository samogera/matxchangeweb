import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kes, kg } from "@/lib/format";

export default async function OrgDashboard() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [{ data: daily }, { data: impact }, { data: pending }, { data: credits }, { data: unpaid }] = await Promise.all([
    db.from("v_daily_intake").select("day, receipts, collectors, kg, cents").eq("org_id", me.org_id!).gte("day", since).order("day", { ascending: false }),
    db.from("v_impact").select("gender, kg, collectors, paid_to_collectors_cents").eq("org_id", me.org_id!),
    db.from("payouts").select("amount_cents").eq("org_id", me.org_id!).eq("status", "pending_approval"),
    db.from("epr_credits").select("kg").eq("org_id", me.org_id!).eq("status", "available"),
    db.from("invoices").select("amount_cents").eq("org_id", me.org_id!).eq("status", "unpaid"),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sum = (rows: any[] | null, f: (r: any) => number) => (rows ?? []).reduce((s: number, r) => s + Number(f(r) ?? 0), 0);
  const women = sum((impact ?? []).filter((r) => r.gender === "female"), (r) => r.paid_to_collectors_cents);
  const totalPaid = sum(impact, (r) => r.paid_to_collectors_cents);

  return (
    <>
      <h1>{me.org_name}</h1>
      <div className="grid">
        <Stat label="Intake, last 30 days" value={kg(sum(daily, (r) => r.kg))} />
        <Stat label="Paid to collectors, 30 days" value={kes(sum(daily, (r) => r.cents))} />
        <Stat label="Payouts waiting approval" value={`${pending?.length ?? 0} · ${kes(sum(pending, (r) => r.amount_cents))}`} />
        <Stat label="EPR credits available" value={kg(sum(credits, (r) => r.kg))} />
        <Stat label="Unpaid invoices" value={kes(sum(unpaid, (r) => r.amount_cents))} />
        <Stat label="Share of earnings to women (all time)" value={totalPaid ? `${Math.round((100 * women) / totalPaid)}%` : "—"} />
      </div>

      <h2>Daily intake</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Day</th><th className="num">Receipts</th><th className="num">Collectors</th><th className="num">Weight</th><th className="num">Paid out</th></tr></thead>
          <tbody>
            {(daily ?? []).map((d) => (
              <tr key={String(d.day)}>
                <td>{day(d.day)}</td><td className="num">{d.receipts}</td><td className="num">{d.collectors}</td>
                <td className="num">{kg(d.kg)}</td><td className="num">{kes(d.cents)}</td>
              </tr>
            ))}
            {!daily?.length && <tr><td colSpan={5} className="muted">No intake in the last 30 days.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="card stat"><div className="label">{label}</div><div className="value">{value}</div></div>;
}
