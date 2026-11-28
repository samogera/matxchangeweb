import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { day, kg, toCents } from "@/lib/format";
import Status from "@/components/Status";
import ActionForm from "@/components/ActionForm";
import { rpc, type ActionState } from "@/lib/actions";

async function sell(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const credits = f.getAll("credit").map(String);
  if (!credits.length) return { error: "Tick at least one credit." };
  return rpc("sell_epr_credits", { p_credits: credits, p_producer: f.get("producer"), p_cents_per_kg: toCents(f.get("price")) },
    "Credits sold; certificate issued", "/org/epr");
}

export default async function Epr() {
  const me = await requirePortal("/org");
  const db = await supabaseServer();
  const [{ data: credits }, { data: producers }, { data: certs }] = await Promise.all([
    db.from("epr_credits").select("id, kg, status, created_at, materials(name), batches(code, evidence_hash), organizations!epr_credits_producer_org_id_fkey(name)")
      .eq("org_id", me.org_id!).order("created_at", { ascending: false }),
    db.from("organizations").select("id, name").in("kind", ["producer", "pro"]).order("name"),
    db.from("epr_certificates").select("id, cert_no, total_kg, issued_at, evidence_hash, organizations!epr_certificates_producer_org_id_fkey(name)")
      .eq("issuer_org_id", me.org_id!).order("issued_at", { ascending: false }),
  ]);
  const available = (credits ?? []).filter((c) => c.status === "available");

  return (
    <>
      <h1>EPR credits</h1>
      <p className="muted">
        A credit is created when a recycler confirms delivery of a batch of EPR-eligible material. Each kg is credited once and
        traces back to every receipt and collector in the batch.
      </p>

      <h2>Sell available credits</h2>
      <div className="card">
        <ActionForm action={sell} submit="Sell and issue certificate" className="">
          <table>
            <thead><tr><th /><th>Batch</th><th>Material</th><th className="num">kg</th><th>Verified</th></tr></thead>
            <tbody>
              {available.map((c) => (
                <tr key={c.id}>
                  <td><input type="checkbox" name="credit" value={c.id} /></td>
                  <td>{(c.batches as unknown as { code: string })?.code}</td>
                  <td>{(c.materials as unknown as { name: string })?.name}</td>
                  <td className="num">{kg(c.kg)}</td>
                  <td>{day(c.created_at)}</td>
                </tr>
              ))}
              {!available.length && <tr><td colSpan={5} className="muted">No credits available yet.</td></tr>}
            </tbody>
          </table>
          <div className="row" style={{ margin: "1rem 0" }}>
            <label>Producer or PRO
              <select name="producer" required defaultValue="">
                <option value="" disabled>Choose…</option>
                {(producers ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label>Price (KES/kg)<input name="price" inputMode="decimal" required style={{ width: 120 }} /></label>
          </div>
        </ActionForm>
      </div>

      <h2>Certificates issued</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Certificate</th><th>Producer</th><th className="num">kg</th><th>Issued</th><th>Evidence hash</th></tr></thead>
          <tbody>
            {(certs ?? []).map((c) => (
              <tr key={c.id}>
                <td><a href={`/certificate/${c.id}`}>{c.cert_no}</a></td>
                <td>{(c.organizations as unknown as { name: string })?.name}</td>
                <td className="num">{kg(c.total_kg)}</td>
                <td>{day(c.issued_at)}</td>
                <td className="muted" style={{ fontFamily: "monospace", fontSize: ".75rem" }}>{c.evidence_hash.slice(0, 16)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>All credits</h2>
      <div className="card scroll">
        <table>
          <thead><tr><th>Batch</th><th className="num">kg</th><th>Status</th><th>Producer</th></tr></thead>
          <tbody>
            {(credits ?? []).map((c) => (
              <tr key={c.id}>
                <td>{(c.batches as unknown as { code: string })?.code}</td>
                <td className="num">{kg(c.kg)}</td>
                <td><Status s={c.status} /></td>
                <td>{(c.organizations as unknown as { name: string } | null)?.name ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
