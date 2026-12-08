import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import PrintButton from "@/app/certificate/[id]/PrintButton";

export const metadata = { title: "EPR compliance report" };

// A producer's verified recovery for one year, by material, with every certificate and its evidence hash.
// Printed to PDF, it is the evidence pack for an EPR return under the Sustainable Waste Management Act, 2022.
type Credit = { kg: number; sold_at: string | null; created_at: string; materials: { code: string; name: string } | null;
  batches: { code: string; verified_at: string | null } | null; organizations: { name: string; county: string | null; nema_licence_no: string | null } | null;
  epr_certificates: { cert_no: string; evidence_hash: string | null; issued_at: string } | null };

export default async function EprReport({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const me = await requirePortal("/producer");
  const { year: y } = await searchParams;
  const now = new Date().getFullYear();
  const year = Math.min(now, Math.max(2024, Number(y) || now));
  const from = `${year}-01-01`, to = `${year + 1}-01-01`;
  const db = await supabaseServer();
  const [{ data: org }, { data: credits }] = await Promise.all([
    db.from("organizations").select("name, brs_no, county").eq("id", me.org_id!).maybeSingle(),
    db.from("epr_credits")
      .select("kg, sold_at, created_at, materials(code, name), batches(code, verified_at), organizations!epr_credits_org_id_fkey(name, county, nema_licence_no), epr_certificates(cert_no, evidence_hash, issued_at)")
      .eq("producer_org_id", me.org_id!).gte("created_at", from).lt("created_at", to).limit(20000),
  ]);
  const cs = (credits ?? []) as unknown as Credit[];
  const byMat = new Map<string, { name: string; kg: number; n: number }>();
  for (const c of cs) {
    const k = c.materials?.code ?? "OTHER", v = byMat.get(k) ?? { name: c.materials?.name ?? "Other", kg: 0, n: 0 };
    byMat.set(k, { ...v, kg: v.kg + Number(c.kg), n: v.n + 1 });
  }
  const total = cs.reduce((a, c) => a + Number(c.kg), 0);
  const fmt = (v: number) => v.toLocaleString("en-KE", { maximumFractionDigits: 1 });
  const d = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" }) : "–");

  return (
    <article className="epr-report">
      <div className="no-print" style={{ display: "flex", gap: ".6rem", alignItems: "center", flexWrap: "wrap", marginBottom: "1rem" }}>
        <Link href="/producer">‹ Back</Link>
        <span className="spacer" style={{ flex: 1 }} />
        <nav className="seg" aria-label="Year">
          {[now - 2, now - 1, now].filter((x) => x >= 2024).map((x) => <Link key={x} href={`/producer/epr-report?year=${x}`} aria-current={x === year ? "page" : undefined}>{x}</Link>)}
        </nav>
        <PrintButton />
      </div>

      <header>
        <h1 style={{ marginBottom: ".2rem" }}>EPR compliance report {year}</h1>
        <p className="muted" style={{ marginTop: 0 }}>Verified recovery of post-consumer material credited to <b>{org?.name}</b>{org?.brs_no ? ` (Reg. ${org.brs_no})` : ""}, 1 January to 31 December {year}. Generated {d(new Date().toISOString())} by MatXchange.</p>
      </header>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Summary by material</h2>
        <table>
          <thead><tr><th>Material</th><th className="num">Credits</th><th className="num">Verified kg</th></tr></thead>
          <tbody>
            {[...byMat.entries()].sort((a, b) => b[1].kg - a[1].kg).map(([k, v]) => <tr key={k}><td>{v.name}</td><td className="num">{v.n}</td><td className="num">{fmt(v.kg)}</td></tr>)}
            {!byMat.size && <tr><td colSpan={3} className="muted">No EPR credits credited to you in {year} yet.</td></tr>}
            <tr className="receipt-total"><th>Total</th><th className="num">{cs.length}</th><th className="num">{fmt(total)} kg ({fmt(total / 1000)} t)</th></tr>
          </tbody>
        </table>
      </section>

      <section className="card scroll">
        <h2 style={{ marginTop: 0 }}>Evidence</h2>
        <table>
          <thead><tr><th>Certificate</th><th>Material</th><th className="num">kg</th><th>Recovered by</th><th>Batch verified</th><th>Evidence hash (SHA-256)</th></tr></thead>
          <tbody>
            {cs.map((c, i) => (
              <tr key={i}>
                <td>{c.epr_certificates?.cert_no ?? "Not yet certified"}</td>
                <td>{c.materials?.name}</td>
                <td className="num">{fmt(Number(c.kg))}</td>
                <td>{c.organizations?.name}{c.organizations?.nema_licence_no ? <div className="cell-sub">NEMA licence {c.organizations.nema_licence_no}</div> : null}</td>
                <td>{c.batches?.code} · {d(c.batches?.verified_at ?? null)}</td>
                <td style={{ fontFamily: "ui-monospace, monospace", fontSize: ".78em", wordBreak: "break-all" }}>{c.epr_certificates?.evidence_hash ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="muted" style={{ fontSize: ".9em" }}>
        Each credit comes from a batch that was weighed at a licensed recovery yard, delivered to a recycler and confirmed on delivery. Every certificate&apos;s evidence hash can be checked against
        the public register at matxchange.co.ke/api/open-data/epr-certificates.csv. Records are tamper-evident: posted weights can only be reversed, never edited, and every change is in an append-only activity log.
      </p>
    </article>
  );
}
