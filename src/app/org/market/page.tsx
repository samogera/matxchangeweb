import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import Market from "@/components/market/Market";
import type { Filters, MarketLot } from "@/components/market/data";

export const metadata = { title: "Marketplace, buyer view" };

export default async function SellerMarket({ searchParams }: { searchParams: Promise<Filters> }) {
  const me = await requirePortal("/org");
  const f = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.rpc("market_lots");
  const all = (data ?? []) as MarketLot[];
  const mine = all.filter((l) => l.seller_org_id === me.org_id);
  const noPhotos = mine.filter((l) => !l.photos.length).length;
  return (
    <>
      <div className="mx-preview">
        <div><b>You&apos;re seeing the marketplace the way buyers see it.</b><span className="muted">{mine.length} of the {all.length} lots are yours{noPhotos ? `, and ${noPhotos} have no photos yet. Lots with photos get more offers.` : "."}</span></div>
        <span className="spacer" />
        <Link className="btn secondary" href="/org/sales">Manage your lots</Link>
      </div>
      <Market all={all} f={f} base="/org/market" mode="seller" myOrg={me.org_id} />
    </>
  );
}
