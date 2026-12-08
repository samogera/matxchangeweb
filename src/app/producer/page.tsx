import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kg } from "@/lib/format";
import Greeting from "@/components/Greeting";
import Kpi from "@/components/Kpi";
import Donut, { PALETTE } from "@/components/Donut";

export default async function Producer() {
  const me = await requirePortal("/producer");
  const db = await supabaseServer();
  const [{ data: certs }, { data: available }] = await Promise.all([
    db.from("epr_certificates").select("id, cert_no, total_kg, issued_at, organizations!epr_certificates_issuer_org_id_fkey(name)")
      .eq("producer_org_id", me.org_id!).order("issued_at", { ascending: false }),
    db.from("epr_credits").select("kg, materials(name), organizations!epr_credits_org_id_fkey(name, phone, email)").eq("status", "available"),
  ]);

  const total = (certs ?? []).reduce((s, c) => s + Number(c.total_kg), 0);
  // available supply grouped by material and yard
  const supply = new Map<string, { material: string; yard: string; contact: string; kg: number }>();
  for (const c of available ?? []) {
    const m = (c.materials as unknown as { name: string }).name;
    const o = c.organizations as unknown as { name: string; phone: string | null; email: string | null };
    const key = m + o.name;
    const cur = supply.get(key) ?? { material: m, yard: o.name, contact: o.email ?? o.phone ?? "", kg: 0 };
    cur.kg += Number(c.kg);
    supply.set(key, cur);
  }

  return (
    <>
      <Greeting name={me.full_name} description="Verified recovery credited to you, ready for your EPR filing." />
      <div className="split">
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
          <Kpi lead label="Recovered for you" value={kg(total)} hint="verified at the recycler's gate" />
          <Kpi label="Certificates" value={certs?.length ?? 0} />
          <Kpi label="Available to buy" value={kg([...supply.values()].reduce((a, s) => a + s.kg, 0))} hint={`from ${new Set([...supply.values()].map((s) => s.yard)).size} yards`} />
          <Kpi label="Materials on offer" value={new Set([...supply.values()].map((s) => s.material)).size} />
        </div>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Supply by material</h2>
          <Donut slices={[...supply.values()].sort((a, b) => b.kg - a.kg).slice(0, 6).map((s, i) => ({ label: `${s.material}, ${s.yard}`, value: s.kg, color: PALETTE[i] }))} caption="available" format={(n) => kg(n)} />
        </section>
      </div>

      <p><a className="btn secondary" href="/producer/epr-report">EPR compliance report (PDF)</a></p>
      <h2>Your certificates</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Certificate</th><th>Issued by</th><th className="num">kg</th><th>Date</th></tr></thead>
          <tbody>
            {(certs ?? []).map((c) => (
              <tr key={c.id}>
                <td><a href={`/certificate/${c.id}`}>{c.cert_no}</a></td>
                <td>{(c.organizations as unknown as { name: string })?.name}</td>
                <td className="num">{kg(c.total_kg)}</td>
                <td>{day(c.issued_at)}</td>
              </tr>
            ))}
            {!certs?.length && <tr><td colSpan={4} className="muted">No certificates yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <h2>Verified credits available to buy</h2>
      <p className="muted">Contact the yard to agree a price; they issue the certificate to you here.</p>
      <div className="card scroll">
        <table>
          <thead><tr><th>Material</th><th>Yard</th><th className="num">Available</th><th>Contact</th></tr></thead>
          <tbody>
            {[...supply.values()].map((s) => (
              <tr key={s.material + s.yard}><td>{s.material}</td><td>{s.yard}</td><td className="num">{kg(s.kg)}</td><td>{s.contact}</td></tr>
            ))}
            {!supply.size && <tr><td colSpan={4} className="muted">None right now.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
