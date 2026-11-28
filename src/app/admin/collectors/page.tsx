import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kes, kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Donut, { PALETTE } from "@/components/Donut";

export const metadata = { title: "Collectors" };

type C = { id: string; full_name: string; phone: string; gender: string | null; ward: string | null; created_at: string; payout_method: string; organizations: { name: string } | null };
type E = { collector_id: string; kg: number; earned_cents: number; last_visit: string };

export default async function Collectors({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePortal("/admin");
  const { q = "" } = await searchParams;
  const db = await supabaseServer();
  let req = db.from("collectors").select("id, full_name, phone, gender, ward, created_at, payout_method, organizations(name)").order("created_at", { ascending: false }).limit(300);
  if (q) req = req.or(`full_name.ilike.%${q.replace(/[,()]/g, "")}%,phone.like.%${q.replace(/\D/g, "")}%`);
  const [{ data }, { data: earn }, { data: pk }] = await Promise.all([req, db.from("v_collector_earnings").select("collector_id, kg, earned_cents, last_visit"),
    db.from("pickups").select("id, material_text, est_kg, location_name, status, collected_at, collectors(full_name), organizations(name)").order("collected_at", { ascending: false }).limit(50)]);
  type PK = { id: string; material_text: string | null; est_kg: number; location_name: string | null; status: string; collected_at: string; collectors: { full_name: string } | null; organizations: { name: string } | null };
  const pks = (pk ?? []) as unknown as PK[];
  const list = (data ?? []) as unknown as C[];
  const e = new Map<string, E>(((earn ?? []) as E[]).map((x) => [x.collector_id, x] as const));
  const genders = ["female", "male", "other", "undisclosed"].map((g, i) => ({ label: g === "undisclosed" ? "Not said" : g[0].toUpperCase() + g.slice(1), value: list.filter((c) => (c.gender ?? "undisclosed") === g).length, color: PALETTE[i] }));
  const totalEarned = [...e.values()].reduce((a, x) => a + Number(x.earned_cents), 0);

  return (
    <>
      <PageHeader title="Collectors" description="Waste pickers and collectors registered at any MatXchange yard." />
      <div className="split">
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
          <Kpi lead label="Registered" value={list.length} />
          <Kpi label="Earned on MatXchange" value={kes(totalEarned)} />
          <Kpi label="Paid by bank" value={list.filter((c) => c.payout_method === "bank").length} hint="the rest by M-Pesa" />
          <Kpi label="Active this month" value={[...e.values()].filter((x) => Date.parse(x.last_visit) > Date.now() - 30 * 864e5).length} />
        </div>
        <section className="card"><h2 style={{ marginTop: 0 }}>Gender</h2><Donut slices={genders} caption="collectors" /></section>
      </div>
      <form className="inline" style={{ margin: "1rem 0" }}><input name="q" defaultValue={q} placeholder="Name or phone" style={{ minWidth: 260 }} /><button className="secondary">Search</button></form>
      <section className="card">
        <div className="scroll"><table>
          <thead><tr><th>Collector</th><th>Yard</th><th>Ward</th><th>Paid by</th><th className="num">kg</th><th className="num">Earned</th><th>Last visit</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id}>
                <td><div className="cell-main">{c.full_name}</div><div className="cell-sub">{c.phone}</div></td>
                <td>{c.organizations?.name}</td><td>{c.ward ?? "—"}</td>
                <td><span className="method-tag"><i className={c.payout_method} />{c.payout_method === "bank" ? "Bank" : "M-Pesa"}</span></td>
                <td className="num">{kg(e.get(c.id)?.kg ?? 0)}</td><td className="num">{kes(e.get(c.id)?.earned_cents ?? 0)}</td>
                <td className="cell-sub">{when(e.get(c.id)?.last_visit)}</td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={7} className="empty">No collectors yet.</td></tr>}
          </tbody>
        </table></div>
      </section>
      <section className="card">
        <div className="card-head"><h2>Pickups logged by collectors</h2><span className="spacer" /><span className="muted">{kg(pks.reduce((a, p) => a + Number(p.est_kg), 0))} in the latest {pks.length}</span></div>
        <div className="scroll"><table>
          <thead><tr><th>When</th><th>Collector</th><th>Material</th><th>Where</th><th>Selling to</th><th className="num">kg (est.)</th></tr></thead>
          <tbody>
            {pks.map((p) => <tr key={p.id}><td className="cell-sub">{when(p.collected_at)}</td><td>{p.collectors?.full_name ?? "Picker (no yard record yet)"}</td><td>{p.material_text ?? "—"}</td><td>{p.location_name ?? "—"}</td><td>{p.organizations?.name ?? "—"}</td><td className="num">{kg(p.est_kg)}</td></tr>)}
            {!pks.length && <tr><td colSpan={6} className="empty">No pickups logged yet. Collectors log them from their phone under My earnings.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
