import { supabaseServer } from "./supabase/server";

export interface PricedMaterial {
  id: string;
  code: string;
  name: string;
  buy_cents_per_kg: number | null;
}

/** All active materials with this org's current buying price (latest active price list wins). */
export async function pricedMaterials(orgId: string): Promise<PricedMaterial[]> {
  const db = await supabaseServer();
  const [{ data: mats }, { data: items }] = await Promise.all([
    db.from("materials").select("id, code, name").eq("active", true).order("name"),
    db.from("price_list_items")
      .select("material_id, buy_cents_per_kg, price_lists!inner(active, valid_from, created_at)")
      .eq("org_id", orgId)
      .eq("price_lists.active", true)
      .lte("price_lists.valid_from", new Date().toISOString().slice(0, 10)),
  ]);
  const best = new Map<string, { price: number; key: string }>();
  for (const i of items ?? []) {
    const pl = i.price_lists as unknown as { valid_from: string; created_at: string };
    const key = pl.valid_from + pl.created_at;
    const cur = best.get(i.material_id);
    if (!cur || key > cur.key) best.set(i.material_id, { price: i.buy_cents_per_kg, key });
  }
  return (mats ?? []).map((m) => ({ ...m, buy_cents_per_kg: best.get(m.id)?.price ?? null }));
}

/** The operator's site, or the org's first site for admins without one. */
export async function currentSite(orgId: string, siteId: string | null) {
  const db = await supabaseServer();
  const q = db.from("sites").select("id, name").eq("org_id", orgId).eq("active", true);
  const { data } = siteId ? await q.eq("id", siteId).limit(1) : await q.order("created_at").limit(1);
  return data?.[0] ?? null;
}
