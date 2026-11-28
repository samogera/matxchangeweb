import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import Kpi from "@/components/Kpi";
import Donut, { PALETTE } from "@/components/Donut";

export const metadata = { title: "EPR registry" };

export default async function Epr() {
  await requirePortal("/admin");
  const db = await supabaseServer();
  const [{ data: credits }, { data: certs }] = await Promise.all([
    db.from("epr_credits").select("kg, status, materials(name)"),
    db.from("epr_certificates").select("id, cert_no, total_kg, issued_at, evidence_hash, issuer:organizations!epr_certificates_issuer_org_id_fkey(name), producer:organizations!epr_certificates_producer_org_id_fkey(name)").order("issued_at", { ascending: false }),
  ]);
  const cs = (credits ?? []) as unknown as { kg: number; status: string; materials: { name: string } }[];
  const byMat = new Map<string, number>();
  cs.forEach((c) => byMat.set(c.materials?.name ?? "Other", (byMat.get(c.materials?.name ?? "Other") ?? 0) + Number(c.kg)));
  const slices = [...byMat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([label, value], i) => ({ label, value, color: PALETTE[i] }));
  const sum = (st: string) => cs.filter((c) => c.status === st).reduce((a, c) => a + Number(c.kg), 0);

  return (
    <>
      <PageHeader title="EPR registry" description="Verified recovery credits and the certificates issued to producers." />
      <div className="split">
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 0 }}>
          <Kpi lead label="Credits issued" value={kg(sum("available") + sum("sold") + sum("retired"))} />
          <Kpi label="Available to buy" value={kg(sum("available"))} />
          <Kpi label="Sold to producers" value={kg(sum("sold"))} />
          <Kpi label="Certificates" value={certs?.length ?? 0} />
        </div>
        <section className="card"><h2 style={{ marginTop: 0 }}>By material</h2><Donut slices={slices} caption="credited" format={(n) => kg(n)} total={kg(slices.reduce((a, s) => a + s.value, 0))} /></section>
      </div>
      <section className="card">
        <h2 style={{ marginTop: 0 }}>Certificates</h2>
        <div className="scroll"><table>
          <thead><tr><th>Certificate</th><th>Issued by</th><th>Producer</th><th className="num">kg</th><th>Issued</th><th>Evidence hash</th></tr></thead>
          <tbody>
            {((certs ?? []) as unknown as { id: string; cert_no: string; total_kg: number; issued_at: string; evidence_hash: string; issuer: { name: string }; producer: { name: string } }[]).map((c) => (
              <tr key={c.id}><td><Link className="row-link" href={`/certificate/${c.id}`}>{c.cert_no}</Link></td><td>{c.issuer?.name}</td><td>{c.producer?.name}</td>
                <td className="num">{kg(c.total_kg)}</td><td className="cell-sub">{when(c.issued_at)}</td><td className="mono">{c.evidence_hash.slice(0, 18)}…</td></tr>
            ))}
            {!certs?.length && <tr><td colSpan={6} className="empty">No certificates issued yet.</td></tr>}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
