import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kg, when } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import ActionForm from "@/components/ActionForm";
import CustodyChain from "@/components/carbon/CustodyChain";
import { rpc, type ActionState } from "@/lib/actions";

export const metadata = { title: "Carbon credits" };

type Est = { material: string; kg: number; factor: number; tco2e: number };
type Project = { id: string; name: string; methodology: string; market: string; kncr_project_id: string | null; county: string | null; status: string; created_at: string };
type Iss = { id: string; project_id: string; period_start: string; period_end: string; material_kg: number; tco2e: number; receipts: number; collectors: number;
  women_share: number | null; evidence_hash: string; status: string; kncr_ref: string | null; serial_range: string | null; buyer: string | null; created_at: string };
const STATUS: Record<string, string> = { draft: "Draft", submitted: "Submitted to KNCR", verified: "Verified", issued: "Issued", retired: "Retired", rejected: "Rejected" };
const t = (n: number) => `${Number(n).toLocaleString("en-KE", { maximumFractionDigits: 2 })} tCO₂e`;

async function newProject(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.from("carbon_projects").insert({ name: f.get("name"), county: f.get("county") || null, market: f.get("market"), kncr_project_id: f.get("kncr") || null });
  if (error) return { error: error.message };
  revalidatePath("/admin/carbon");
  return { ok: "Project created" };
}
async function newIssuance(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  return rpc("create_carbon_issuance", { p_project: f.get("project"), p_from: f.get("from"), p_to: f.get("to") }, "Monitoring period frozen with its evidence fingerprint", "/admin/carbon");
}
async function updateIssuance(_: ActionState, f: FormData): Promise<ActionState> {
  "use server";
  const db = await supabaseServer();
  const status = String(f.get("status"));
  const stamp: Record<string, string> = { submitted: "submitted_at", issued: "issued_at", retired: "retired_at" };
  const { error } = await db.from("carbon_issuances").update({
    status, kncr_ref: f.get("kncr_ref") || null, serial_range: f.get("serial_range") || null, buyer: f.get("buyer") || null,
    ...(stamp[status] ? { [stamp[status]]: new Date().toISOString() } : {}),
  }).eq("id", String(f.get("id")));
  if (error) return { error: error.message };
  revalidatePath("/admin/carbon");
  return { ok: "Saved" };
}

export default async function Carbon({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requirePortal("/admin");
  const sp = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + "01";
  const from = sp.from ?? monthStart, to = sp.to ?? today;
  const db = await supabaseServer();
  const toEnd = `${to}T23:59:59+03:00`, fromStart = `${from}T00:00:00+03:00`;
  const [{ data: est }, { data: all }, { data: projects }, { data: issuances }, { data: cols }, { data: pays }, { data: geo }, { data: trips }] = await Promise.all([
    db.rpc("carbon_estimate", { p_from: from, p_to: to }),
    db.rpc("carbon_estimate", { p_from: "2020-01-01", p_to: today }),
    db.from("carbon_projects").select("*").order("created_at"),
    db.from("carbon_issuances").select("*").order("period_end", { ascending: false }),
    db.from("collections").select("collector_id, total_kg, total_cents, org_id, collectors(gender)").eq("status", "posted").gte("posted_at", fromStart).lte("posted_at", toEnd).limit(50000),
    db.from("payouts").select("status, mpesa_receipt").gte("created_at", fromStart).lte("created_at", toEnd).limit(50000),
    db.from("collectors").select("lat").eq("active", true).limit(50000),
    db.from("trips").select("load_kg").eq("status", "delivered").gte("delivered_at", fromStart).lte("delivered_at", toEnd),
  ]);
  type Col = { collector_id: string; total_kg: number; total_cents: number; org_id: string; collectors: { gender: string | null } | null };
  const cs = (cols ?? []) as unknown as Col[];
  const people = new Set(cs.map((c) => c.collector_id)).size;
  const yards = new Set(cs.map((c) => c.org_id)).size;
  const paidOut = cs.reduce((a, c) => a + Number(c.total_cents), 0);
  const womenCents = cs.filter((c) => c.collectors?.gender === "female").reduce((a, c) => a + Number(c.total_cents), 0);
  const py = (pays ?? []) as { status: string; mpesa_receipt: string | null }[];
  const verifiedPay = py.length ? Math.round((100 * py.filter((x) => x.status === "paid" && x.mpesa_receipt).length) / py.length) : 0;
  const gs = (geo ?? []) as { lat: number | null }[];
  const geoShare = gs.length ? Math.round((100 * gs.filter((x) => x.lat != null).length) / gs.length) : 0;
  const deliveredKg = ((trips ?? []) as { load_kg: number }[]).reduce((a, x) => a + Number(x.load_kg), 0);
  const kes = (c: number) => `KES ${Math.round(c / 100).toLocaleString("en-KE")}`;
  const e = (est ?? []) as Est[], everything = (all ?? []) as Est[];
  const ps = (projects ?? []) as Project[], is = (issuances ?? []) as Iss[];
  const sum = (xs: Est[], k: "kg" | "tco2e") => xs.reduce((a, x) => a + Number(x[k]), 0);
  const issued = is.filter((x) => ["issued", "retired"].includes(x.status)).reduce((a, x) => a + Number(x.tco2e), 0);
  const maxT = Math.max(0.001, ...e.map((x) => Number(x.tco2e)));

  return (
    <>
      <PageHeader title="Carbon credits" description="Emissions avoided by every weighed kilo, packaged for the Kenya National Carbon Registry with a tamper-evident evidence trail.">
        <a className="btn" href="#period">Prepare a monitoring period</a>
      </PageHeader>

      <section className="reg">
        <div className="reg-main">
          <div className="reg-id">
            <span className="reg-k">Project</span>
            <h2>{ps[0]?.name ?? "No project yet"}</h2>
            <p className="muted">{ps[0]?.kncr_project_id ? `KNCR project ${ps[0].kncr_project_id}` : "Not yet registered on KNCR"} · {ps[0]?.county ?? "Kenya"} · {ps[0] ? ({ voluntary: "Voluntary market", compliance: "Compliance market", article6: "Article 6" } as Record<string, string>)[ps[0].market] ?? ps[0].market : "—"}</p>
          </div>
          <dl className="reg-facts">
            <div><dt>Methodology</dt><dd>{ps[0]?.methodology ?? "Recycling of waste materials"}<span>Per-material emission factors, aligned with CDM AMS-III.AJ</span></dd></div>
            <div><dt>Host country</dt><dd>Kenya<span>Climate Change Act, Carbon Markets Regulations 2024</span></dd></div>
            <div><dt>Registry</dt><dd>Kenya National Carbon Registry<span>Run by NEMA with the Climate Change Directorate</span></dd></div>
            <div><dt>Evidence</dt><dd>Weighed receipts, M-Pesa payouts, GPS trips<span>Each period sealed with a SHA-256 fingerprint</span></dd></div>
          </dl>
        </div>
        <div className="reg-total">
          <span className="reg-k">Emissions avoided, all time</span>
          <b>{Number(sum(everything, "tco2e")).toLocaleString("en-KE", { maximumFractionDigits: 2 })}<small>tCO₂e</small></b>
          <span className="muted">from {kg(sum(everything, "kg"))} recycled. Gross estimate before third-party verification.</span>
          <div className="reg-split">
            <div><span>This period</span><b>{t(sum(e, "tco2e"))}</b></div>
            <div><span>Issued or retired</span><b>{t(issued)}</b></div>
            <div><span>Periods frozen</span><b>{is.length}</b></div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>Chain of custody, {from} to {to}</h2><span className="spacer" /><span className="muted">every kilo traced from hand to registry</span></div>
        <CustodyChain steps={[
          { k: "collect", title: "Collected", value: `${people}`, detail: `collectors paid ${kes(paidOut)}` },
          { k: "aggregate", title: "Weighed at yards", value: kg(sum(e, "kg")), detail: `${cs.length} receipts across ${yards} yard${yards === 1 ? "" : "s"}` },
          { k: "move", title: "Transported", value: kg(deliveredKg), detail: "delivered with GPS trip records" },
          { k: "recycle", title: "Recycled", value: `${e.length}`, detail: "material streams processed" },
          { k: "certify", title: "Ready for registry", value: t(sum(e, "tco2e")), detail: "avoided, awaiting verification" },
        ]} />
      </section>

      <div className="split even">
        <section className="card">
          <div className="card-head"><h2>Data quality</h2><span className="spacer" /><span className="muted">what a verifier will check</span></div>
          <ul className="dq">
            <li><span>Payouts confirmed by an M-Pesa receipt</span><div className="dq-bar"><i style={{ width: `${verifiedPay}%` }} /></div><b>{verifiedPay}%</b></li>
            <li><span>Collectors with a registered location</span><div className="dq-bar"><i style={{ width: `${geoShare}%` }} /></div><b>{geoShare}%</b></li>
            <li><span>Receipts sealed into a frozen period</span><div className="dq-bar"><i style={{ width: `${is.length ? 100 : 0}%` }} /></div><b>{is.length ? "Yes" : "Not yet"}</b></li>
            <li><span>Emission factor set for every material</span><div className="dq-bar"><i style={{ width: `${e.length ? (100 * e.filter((x) => Number(x.factor) > 0).length) / e.length : 0}%` }} /></div><b>{e.filter((x) => Number(x.factor) > 0).length}/{e.length}</b></li>
          </ul>
          {is[0] && <p className="cell-sub" style={{ marginBottom: 0 }}>Latest fingerprint <span className="mono">{is[0].evidence_hash.slice(0, 24)}…</span></p>}
        </section>
        <section className="card">
          <div className="card-head"><h2>Sustainable Development Goals</h2><span className="spacer" /><span className="muted">this period</span></div>
          <ul className="sdg">
            <li><i>1</i><div><b>No poverty</b><span>{kes(paidOut)} paid straight to {people} informal collectors</span></div></li>
            <li><i>5</i><div><b>Gender equality</b><span>{paidOut ? Math.round((100 * womenCents) / paidOut) : 0}% of collector pay earned by women</span></div></li>
            <li><i>8</i><div><b>Decent work</b><span>Every collector gets a receipt and a traceable digital payment</span></div></li>
            <li><i>12</i><div><b>Responsible consumption</b><span>{kg(sum(e, "kg"))} kept out of dumpsites and back in production</span></div></li>
            <li><i>13</i><div><b>Climate action</b><span>{t(sum(e, "tco2e"))} of emissions avoided</span></div></li>
          </ul>
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Avoided emissions by material</h2><span className="spacer" />
          <form className="inline">
            <input type="date" name="from" defaultValue={from} aria-label="From" /><input type="date" name="to" defaultValue={to} aria-label="To" />
            <button className="secondary">Show</button>
          </form>
        </div>
        <div className="bars">
          {e.map((x) => (
            <div key={x.material} className="b">
              <div className="row1"><span>{x.material} <span className="cell-sub">· {kg(x.kg)} × {x.factor} kg CO₂e/kg</span></span><b>{t(x.tco2e)}</b></div>
              <div className="rail"><span style={{ width: `${(100 * Number(x.tco2e)) / maxT}%`, background: "var(--ink)" }} /></div>
            </div>
          ))}
          {!e.length && <p className="muted">No weighed material in this period yet.</p>}
        </div>
        <p className="cell-sub" style={{ marginBottom: 0 }}>Factors are set per material under <Link href="/admin/materials">Materials</Link>. Replace the defaults with the factors in your approved methodology before submitting.</p>
      </section>

      <section className="card" id="period">
        <h2 style={{ marginTop: 0 }}>Monitoring periods</h2>
        <div className="scroll"><table>
          <thead><tr><th>Period</th><th className="num">Material</th><th className="num">Avoided</th><th>Evidence</th><th>Status and registry details</th></tr></thead>
          <tbody>
            {is.map((x) => (
              <tr key={x.id}>
                <td><div className="cell-main">{x.period_start} → {x.period_end}</div><div className="cell-sub">{ps.find((p) => p.id === x.project_id)?.name} · {x.receipts} receipts, {x.collectors} collectors{x.women_share != null ? `, ${x.women_share}% women` : ""}</div></td>
                <td className="num">{kg(x.material_kg)}</td>
                <td className="num"><b>{t(x.tco2e)}</b></td>
                <td><span className="mono" title={x.evidence_hash}>{x.evidence_hash.slice(0, 12)}…</span><div><Link href={`/admin/carbon/${x.id}/export`} prefetch={false}>Download for KNCR</Link></div></td>
                <td>
                  <ActionForm action={updateIssuance} submit="Save" variant="secondary">
                    <input type="hidden" name="id" value={x.id} />
                    <select name="status" defaultValue={x.status} aria-label="Status">{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                    <input name="kncr_ref" defaultValue={x.kncr_ref ?? ""} placeholder="KNCR reference" aria-label="KNCR reference" />
                    <input name="serial_range" defaultValue={x.serial_range ?? ""} placeholder="Serial numbers" aria-label="Serial numbers" />
                    <input name="buyer" defaultValue={x.buyer ?? ""} placeholder="Buyer" aria-label="Buyer" />
                  </ActionForm>
                </td>
              </tr>
            ))}
            {!is.length && <tr><td colSpan={5} className="empty">No monitoring periods yet. Create a project, then freeze a period below.</td></tr>}
          </tbody>
        </table></div>
        {ps.length > 0 && (
          <ActionForm action={newIssuance} submit="Freeze period" className="grid-form">
            <label>Project<select name="project" required>{ps.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label>From<input type="date" name="from" defaultValue={from} required /></label>
            <label>To<input type="date" name="to" defaultValue={to} required /></label>
          </ActionForm>
        )}
      </section>

      <div className="split even">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Projects</h2>
          <ul className="txl">
            {ps.map((p) => (
              <li key={p.id}>
                <span className="tx-ic in" aria-hidden="true">☁</span>
                <div style={{ minWidth: 0 }}><div className="tx-t">{p.name}</div><div className="tx-s">{p.market} · {p.county ?? "Kenya"} · {p.kncr_project_id ? `KNCR ${p.kncr_project_id}` : "not yet on KNCR"}</div></div>
                <div className="tx-a"><span className="pill">{p.status}</span><small>{when(p.created_at).split(",")[0]}</small></div>
              </li>
            ))}
            {!ps.length && <li style={{ display: "block" }} className="muted">No projects yet.</li>}
          </ul>
          <ActionForm action={newProject} submit="Create project" className="grid-form">
            <label>Project name<input name="name" required placeholder="Nairobi plastics recovery" /></label>
            <label>County<input name="county" placeholder="Nairobi" /></label>
            <label>Market<select name="market" defaultValue="voluntary"><option value="voluntary">Voluntary</option><option value="compliance">Compliance</option><option value="article6">Article 6</option></select></label>
            <label>KNCR project ID<input name="kncr" placeholder="Once registered" /></label>
          </ActionForm>
        </section>
        <section className="card kncr">
          <h2 style={{ marginTop: 0 }}>Kenya National Carbon Registry</h2>
          <p>Kenya launched its National Carbon Registry (KNCR) in February 2026. NEMA runs it with the Climate Change Directorate, and every carbon project in Kenya is recorded there.</p>
          <ol>
            <li>Create a project here and register it on KNCR. Then add the project ID it gives you.</li>
            <li>Freeze each monitoring period. MatXchange totals the weighed, posted receipts and seals them with a SHA-256 fingerprint, so a tonne can never be counted twice.</li>
            <li>Download the period file and submit it with your verification report on the KNCR portal.</li>
            <li>Record the KNCR reference and serial numbers here when credits are issued, and the buyer when they&apos;re retired.</li>
          </ol>
          <p className="cell-sub" style={{ marginBottom: 0 }}>KNCR doesn&apos;t offer a public API yet, so submission is a file upload for now. The export follows the registry&apos;s project and issuance fields, so a direct connection can be added once NEMA opens one.</p>
        </section>
      </div>
    </>
  );
}
