import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kg } from "@/lib/format";
import PrintButton from "./PrintButton";

// Printable EPR certificate with its evidence trail (save as PDF from the browser).
export default async function Certificate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getMe())) redirect("/login");
  const db = await supabaseServer();
  const { data: cert } = await db
    .from("epr_certificates")
    .select("cert_no, total_kg, issued_at, evidence_hash, issuer:organizations!epr_certificates_issuer_org_id_fkey(name), producer:organizations!epr_certificates_producer_org_id_fkey(name)")
    .eq("id", id)
    .maybeSingle();
  if (!cert) notFound();
  const { data: rows } = await db.rpc("certificate_evidence", { p_cert: id });
  const issuer = (cert.issuer as unknown as { name: string }).name;
  const producer = (cert.producer as unknown as { name: string }).name;
  type Ev = { batch_code: string; material: string; verified_kg: number; receipts: number; collectors: number;
    women_collectors: number; first_intake: string; last_intake: string; recycler: string; delivered_at: string; evidence_hash: string };
  const ev = (rows ?? []) as Ev[];

  return (
    <main style={{ maxWidth: 860 }}>
      <div className="row no-print"><span className="spacer" /><PrintButton /></div>
      <div className="card">
        <div className="muted">Extended Producer Responsibility · recovery certificate</div>
        <h1 style={{ marginTop: ".25rem" }}>{cert.cert_no}</h1>
        <p>
          <b>{issuer}</b> certifies that <b>{kg(cert.total_kg)}</b> of post-consumer material was collected, weighed,
          and delivered to a recycler, and is credited to <b>{producer}</b>. The credit cannot be reused.
        </p>
        <p className="muted">Issued {day(cert.issued_at)}</p>

        <h2>Evidence</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Batch</th><th>Material</th><th className="num">Verified kg</th><th className="num">Receipts</th>
              <th className="num">Collectors (women)</th><th>Collected</th><th>Recycler</th></tr></thead>
            <tbody>
              {ev.map((r) => (
                <tr key={r.batch_code}>
                  <td>{r.batch_code}</td><td>{r.material}</td><td className="num">{kg(r.verified_kg)}</td>
                  <td className="num">{r.receipts}</td><td className="num">{r.collectors} ({r.women_collectors})</td>
                  <td>{day(r.first_intake)} – {day(r.last_intake)}</td><td>{r.recycler} · {day(r.delivered_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ fontFamily: "monospace", fontSize: ".75rem", wordBreak: "break-all" }}>
          Evidence hash (SHA-256 over every batch and receipt line): {cert.evidence_hash}
        </p>
      </div>
    </main>
  );
}
