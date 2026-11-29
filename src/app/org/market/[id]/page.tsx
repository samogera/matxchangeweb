import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import LotDetail, { type Journey } from "@/components/market/LotDetail";
import type { MarketLot } from "@/components/market/data";

export const metadata = { title: "Lot, buyer view" };

export default async function SellerLot({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePortal("/org");
  const { id } = await params;
  const db = await supabaseServer();
  const [{ data: lots }, { data: j }] = await Promise.all([db.rpc("market_lots"), db.rpc("lot_journey", { p_batch: id })]);
  const l = ((lots ?? []) as MarketLot[]).find((x) => x.id === id);
  if (!l) return notFound();
  const mine = l.seller_org_id === me.org_id;
  const actions = mine
    ? <div className="lx-actions"><p className="muted" style={{ margin: 0 }}>This is your lot. Buyers see a Buy button and an offer form here.</p><Link className="btn" href={`/org/sales#lot-${l.id}`}>Edit price and photos</Link></div>
    : <p className="muted" style={{ margin: 0 }}>Another seller&apos;s lot, shown as buyers see it.</p>;
  return <LotDetail l={l} j={j as Journey | null} base="/org/market" actions={actions} mine={mine} />;
}
