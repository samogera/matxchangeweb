import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import Market from "@/components/market/Market";
import type { Filters, MarketLot } from "@/components/market/data";

export const metadata = { title: "Marketplace" };

export default async function Marketplace({ searchParams }: { searchParams: Promise<Filters> }) {
  const me = await requirePortal("/buyer");
  const f = await searchParams;
  const db = await supabaseServer();
  const [{ data: lots }, { data: myBids }] = await Promise.all([
    db.rpc("market_lots"),
    db.from("bids").select("batch_id, cents_per_kg, status").eq("buyer_org_id", me.org_id!),
  ]);
  const offers = new Map<string, { cents_per_kg: number; status: string }>((myBids ?? []).map((b: { batch_id: string; cents_per_kg: number; status: string }) => [b.batch_id, b]));
  return <Market all={(lots ?? []) as MarketLot[]} f={f} base="/buyer/market" mode="buyer" myOrg={me.org_id} offers={offers} />;
}
