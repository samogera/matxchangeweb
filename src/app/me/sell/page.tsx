import Link from "next/link";
import { requirePortal } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { kesPerKg } from "@/lib/format";
import LiveMap, { type MapPlace } from "@/components/LiveMap";

export const metadata = { title: "Where to sell" };

type Place = { org_id: string; name: string; kind: string; county: string | null; phone: string | null; site: string | null; ward: string | null; lat: number | null; lng: number | null; prices: { material: string; cents: number }[] };

// Every yard and aggregator on MatXchange, with what they pay, so a collector knows where to take each load.
export default async function WhereToSell({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  await requirePortal("/me");
  const { m } = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.rpc("places_to_sell");
  const all = (data ?? []) as Place[];
  const materials = [...new Set(all.flatMap((p) => p.prices.map((x) => x.material)))].sort();
  const price = (p: Place) => (m ? p.prices.find((x) => x.material === m)?.cents ?? null : null);
  const list = m ? all.filter((p) => price(p) != null).sort((a, b) => Number(price(b)) - Number(price(a))) : all;
  const best = m && list[0] ? price(list[0]) : null;
  const places: MapPlace[] = list.filter((p) => p.lat != null && p.lng != null).map((p) => ({ lat: Number(p.lat), lng: Number(p.lng), label: `${p.name}${m && price(p) ? ` · ${kesPerKg(price(p))}` : ""}`, kind: "yard" }));

  return (
    <>
      <header className="wl-head">
        <div><h1>Where to sell</h1><p className="muted">Yards and aggregators that buy on MatXchange. Pick a material to see who pays the most for it.</p></div>
      </header>
      <nav className="mk-chips" aria-label="Material">
        <Link href="/me/sell" aria-current={!m ? "true" : undefined}>All buyers</Link>
        {materials.map((x) => <Link key={x} href={`/me/sell?m=${encodeURIComponent(x)}`} aria-current={m === x ? "true" : undefined}>{x}</Link>)}
      </nav>
      <section className="card" style={{ padding: 0, overflow: "hidden" }}>
        <LiveMap places={places} height={360} live={false} />
      </section>
      <div className="sell-grid">
        {list.map((p) => {
          const here = price(p);
          return (
            <article key={p.org_id} className="sell">
              <header>
                <div>
                  <h2>{p.name}</h2>
                  <p className="muted">{p.kind === "aggregator" ? "Aggregator" : "Recovery yard"} · {[p.ward, p.county].filter(Boolean).join(", ") || "Kenya"}</p>
                </div>
                {here != null && <span className={`sell-price${here === best ? " best" : ""}`}>{kesPerKg(here)}{here === best && <em>Best price</em>}</span>}
              </header>
              <ul className="sell-prices">
                {p.prices.slice(0, 6).map((x) => (
                  <li key={x.material} className={x.material === m ? "on" : undefined}><span>{x.material}</span><b>{kesPerKg(x.cents)}</b></li>
                ))}
                {!p.prices.length && <li className="muted">Prices on request</li>}
              </ul>
              <div className="sell-actions">
                {p.lat != null && <a className="btn" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">Directions</a>}
                {p.phone && <a className="btn secondary" href={`tel:+${p.phone.replace(/\D/g, "")}`}>Call</a>}
              </div>
            </article>
          );
        })}
        {!list.length && <div className="card empty">No buyers listed for this material yet.</div>}
      </div>
      <p className="cell-sub" style={{ marginTop: "1rem" }}>Prices are what each yard pays per kilo today. Final pay depends on the weight and grade at their scale.</p>
    </>
  );
}
