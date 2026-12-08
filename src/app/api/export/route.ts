import { getMe } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { tabular } from "@/lib/tabular";

// Lets a signed-in organization take all of its own records out of MatXchange as CSV or JSON.
// Row-level security means each user only ever gets their own organization's rows.
// /api/export?dataset=receipts|batches|epr-credits|materials&format=csv|json
type Mapper = (r: any) => Record<string, unknown>;
const SETS: Record<string, { q: (db: Awaited<ReturnType<typeof supabaseServer>>, org: string) => PromiseLike<{ data: unknown; error: unknown }>; map: Mapper }> = {
  receipts: {
    q: (db: Awaited<ReturnType<typeof supabaseServer>>, org: string) =>
      db.from("collection_lines").select("weight_kg, unit_cents_per_kg, amount_cents, manual, materials(code, name), collections!inner(receipt_no, status, captured_at, posted_at, sites(name, county))").eq("org_id", org).limit(100000),
    map: (r: any) => ({ receipt_no: r.collections?.receipt_no, status: r.collections?.status, captured_at: r.collections?.captured_at, posted_at: r.collections?.posted_at, site: r.collections?.sites?.name, county: r.collections?.sites?.county, material_code: r.materials?.code, material: r.materials?.name, weight_kg: r.weight_kg, price_kes_per_kg: r.unit_cents_per_kg / 100, amount_kes: r.amount_cents / 100, manual_entry: r.manual }),
  },
  batches: {
    q: (db: Awaited<ReturnType<typeof supabaseServer>>, org: string) =>
      db.from("batches").select("code, status, weight_kg, verified_kg, ask_cents_per_kg, opened_at, closed_at, listed_at, verified_at, evidence_hash, materials(code, name), sites(name)").eq("org_id", org).limit(100000),
    map: (r: any) => ({ code: r.code, status: r.status, material_code: r.materials?.code, material: r.materials?.name, site: r.sites?.name, weight_kg: r.weight_kg, verified_kg: r.verified_kg, ask_kes_per_kg: r.ask_cents_per_kg == null ? null : r.ask_cents_per_kg / 100, opened_at: r.opened_at, closed_at: r.closed_at, listed_at: r.listed_at, verified_at: r.verified_at, evidence_hash: r.evidence_hash }),
  },
  "epr-credits": {
    q: (db: Awaited<ReturnType<typeof supabaseServer>>, org: string) =>
      db.from("epr_credits").select("kg, status, cents_per_kg, sold_at, created_at, materials(code, name), batches(code)").eq("org_id", org).limit(100000),
    map: (r: any) => ({ batch: r.batches?.code, material_code: r.materials?.code, material: r.materials?.name, kg: r.kg, status: r.status, price_kes_per_kg: r.cents_per_kg == null ? null : r.cents_per_kg / 100, created_at: r.created_at, sold_at: r.sold_at }),
  },
};

export async function GET(req: Request) {
  const me = await getMe();
  if (!me?.org_id) return Response.json({ error: "Sign in to export your organization's records" }, { status: 401 });
  const url = new URL(req.url);
  const name = url.searchParams.get("dataset") ?? "receipts";
  const set = SETS[name];
  if (!set) return Response.json({ error: "Unknown dataset", datasets: Object.keys(SETS) }, { status: 404 });
  const db = await supabaseServer();
  const { data, error } = await set.q(db, me.org_id);
  if (error) return Response.json({ error: "Could not export right now" }, { status: 503 });
  const stamp = new Date().toISOString().slice(0, 10);
  return tabular(((data ?? []) as any[]).map((r) => set.map(r)), url.searchParams.get("format"), `matxchange-${name}-${stamp}`, { "Cache-Control": "no-store" });
}
