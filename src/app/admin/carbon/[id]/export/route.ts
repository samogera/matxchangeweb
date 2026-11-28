import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Monitoring-period file for the Kenya National Carbon Registry submission (JSON).
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in" }, { status: 401 });
  const { data: i } = await db.from("carbon_issuances").select("*, carbon_projects(*)").eq("id", id).maybeSingle();
  if (!i) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const p = i.carbon_projects as Record<string, unknown>;
  const body = {
    registry: "Kenya National Carbon Registry (KNCR)",
    generated_at: new Date().toISOString(),
    project_proponent: { name: "Matxchange Ltd", country: "KE", contact: "samuel@matxchange.co.ke" },
    project: { id: p.id, kncr_project_id: p.kncr_project_id, name: p.name, methodology: p.methodology, standard: p.standard, market: p.market, county: p.county, sector: "Waste handling and disposal (recycling)" },
    monitoring_period: { start: i.period_start, end: i.period_end },
    quantification: {
      unit: "tCO2e", total_emission_reductions: Number(i.tco2e), material_recovered_kg: Number(i.material_kg),
      by_material: i.breakdown, approach: "Weighed recycled tonnage × material-specific avoided-emission factor (kg CO2e per kg).",
    },
    evidence: {
      receipts: i.receipts, collectors: i.collectors, women_share_percent: i.women_share,
      hash_algorithm: "SHA-256 over sorted 'collection_id:total_kg' of every posted receipt in the period",
      evidence_hash: i.evidence_hash, audit_trail: "Append-only audit log on MatXchange; receipts traceable to signed scale readings and M-Pesa payouts.",
    },
    status: { current: i.status, kncr_reference: i.kncr_ref, serial_range: i.serial_range, buyer: i.buyer },
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="kncr-${i.period_start}-${i.period_end}.json"` },
  });
}
