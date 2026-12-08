import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import { tabular } from "@/lib/tabular";

import { DATASETS } from "@/lib/openData";

// Public, non-personal open data. No sign-in, CSV or JSON, free to reuse under CC BY 4.0. See /open-data.
const CORS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600", "X-License": "CC-BY-4.0" };
const isDate = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);

export async function GET(req: Request, { params }: { params: Promise<{ dataset: string }> }) {
  const { dataset } = await params;
  const name = dataset.replace(/\.(csv|json)$/, "");
  const ds = DATASETS[name];
  if (!ds) return Response.json({ error: "Unknown dataset", datasets: Object.keys(DATASETS) }, { status: 404, headers: CORS });
  const url = new URL(req.url);
  const format = dataset.endsWith(".csv") ? "csv" : dataset.endsWith(".json") ? "json" : url.searchParams.get("format");
  const args = name === "tonnage" ? { p_from: isDate(url.searchParams.get("from")), p_to: isDate(url.searchParams.get("to")) } : {};
  const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await db.rpc(ds.fn, args);
  if (error) return Response.json({ error: "Could not load this dataset right now" }, { status: 503, headers: CORS });
  return tabular((data ?? []) as Record<string, unknown>[], format, `matxchange-${name}`, CORS, ds.columns);
}

export function OPTIONS() {
  return new Response(null, { headers: { ...CORS, "Access-Control-Allow-Methods": "GET, OPTIONS" } });
}
