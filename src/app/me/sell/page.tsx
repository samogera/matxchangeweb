import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import SellBoard, { type Place } from "./SellBoard";

export const metadata = { title: "Where to sell" };


// Every yard and aggregator on MatXchange, with what they pay, so a collector knows where to take each load.
export default async function WhereToSell({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requirePortal("/me");
  const { m } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.rpc("places_to_sell");
  const all = (data ?? []) as Place[];
  const materials = [...new Set(all.flatMap((p) => p.prices.map((x) => x.material)))].sort();
  const price = (p: Place) => (m ? p.prices.find((x) => x.material === m)?.cents ?? null : null);
  const list = m ? all.filter((p) => price(p) != null).sort((a, b) => Number(price(b)) - Number(price(a))) : [...all].sort((a, b) => Number(b.prices.length > 0) - Number(a.prices.length > 0));
  const best = m && list[0] ? price(list[0]) : null;

  return (
    <>
      <header className="wl-head">
        <div><h1>Where to sell</h1><p className="muted">Yards and aggregators that buy on MatXchange. Pick a material to see who pays the most for it.</p></div>
      </header>
      <nav className="mk-chips" aria-label="Material">
        <Link href="/me/sell" aria-current={!m ? "true" : undefined}>All buyers</Link>
        {materials.map((x) => <Link key={x} href={`/me/sell?m=${encodeURIComponent(x)}`} aria-current={m === x ? "true" : undefined}>{x}</Link>)}
      </nav>
      <SellBoard list={list} m={m} best={best} />
      <p className="cell-sub" style={{ marginTop: "1rem" }}>Prices are what each yard pays per kilo today. Final pay depends on the weight and grade at their scale.</p>
    </>
  );
}
