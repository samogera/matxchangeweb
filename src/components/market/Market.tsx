import Link from "next/link";
import { kesPerKg, kg } from "@/lib/format";
import { PRICES, SIZES, SORTS, ago, applyFilters, photoUrl, stockPhoto, tint, type Filters, type MarketLot } from "./data";

// The marketplace grid with a filter rail, shared by buyers (who buy) and sellers (who preview it as buyers see it).
export default function Market({ all, f, base, mode, myOrg, offers }: {
  all: MarketLot[]; f: Filters; base: string; mode: "buyer" | "seller"; myOrg: string | null;
  offers?: Map<string, { cents_per_kg: number; status: string }>;
}) {
  const lots = applyFilters(all, f);
  const href = (o: Partial<Filters>) => {
    const p = new URLSearchParams(Object.entries({ ...f, ...o }).filter(([, v]) => v) as [string, string][]);
    return `${base}${p.toString() ? `?${p}` : ""}`;
  };
  const count = (pred: (l: MarketLot) => boolean) => all.filter(pred).length;
  const cats = [...new Set(all.map((l) => l.category))].sort();
  const mats = [...new Map(all.filter((l) => !f.cat || l.category === f.cat).map((l) => [l.material_id, l.material])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const counties = [...new Set(all.map((l) => l.county).filter(Boolean))].sort() as string[];
  const cheapest = new Map<string, number>();
  for (const l of all) if (l.ask_cents_per_kg != null && (cheapest.get(l.material_id) ?? Infinity) > l.ask_cents_per_kg) cheapest.set(l.material_id, l.ask_cents_per_kg);
  const active: [string, keyof Filters][] = [
    ...(f.cat ? [[f.cat, "cat"]] as [string, keyof Filters][] : []),
    ...(f.m ? [[all.find((l) => l.material_id === f.m)?.material ?? "Material", "m"]] as [string, keyof Filters][] : []),
    ...(f.county ? [[f.county, "county"]] as [string, keyof Filters][] : []),
    ...(f.price ? [[PRICES.find((p) => p[0] === f.price)?.[1] ?? "", "price"]] as [string, keyof Filters][] : []),
    ...(f.size ? [[SIZES.find((p) => p[0] === f.size)?.[1] ?? "", "size"]] as [string, keyof Filters][] : []),
    ...(f.photos ? [["With photos", "photos"]] as [string, keyof Filters][] : []),
  ];
  const totalKg = lots.reduce((a, l) => a + Number(l.weight_kg), 0);

  return (
    <div className="mx">
      <form className="mx-search" action={base}>
        {Object.entries(f).filter(([k, v]) => v && k !== "q" && k !== "county").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="mx-loc">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
          <select name="county" defaultValue={f.county ?? ""} aria-label="County"><option value="">All of Kenya</option>{counties.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <input name="q" defaultValue={f.q} placeholder="Search PET, cardboard, a seller or a lot number" aria-label="Search the marketplace" />
        <button>Search</button>
      </form>

      <div className="mx-body">
        <aside className="mx-rail" aria-label="Filters">
          <div className="mx-rail-head"><b>Filter</b>{active.length > 0 && <Link href={href({ cat: undefined, m: undefined, county: undefined, price: undefined, size: undefined, photos: undefined })}>Clear all</Link>}</div>
          <section>
            <h3>Categories</h3>
            <Link href={href({ cat: undefined, m: undefined })} aria-current={!f.cat ? "true" : undefined}>All materials<span>{all.length}</span></Link>
            {cats.map((c) => <Link key={c} href={href({ cat: c, m: undefined })} aria-current={f.cat === c ? "true" : undefined}>{c}<span>{count((l) => l.category === c)}</span></Link>)}
          </section>
          {mats.length > 1 && (
            <section>
              <h3>{f.cat ? `${f.cat} types` : "Material"}</h3>
              {mats.map(([id, name]) => <Link key={id} className="ck" href={href({ m: f.m === id ? undefined : id })} aria-current={f.m === id ? "true" : undefined}>{name}<span>{count((l) => l.material_id === id)}</span></Link>)}
            </section>
          )}
          <section>
            <h3>Price per kg</h3>
            {PRICES.map(([k, l]) => <Link key={k} className="mx-pill" href={href({ price: f.price === k ? undefined : k })} aria-current={f.price === k ? "true" : undefined}>{l}</Link>)}
          </section>
          <section>
            <h3>Lot size</h3>
            {SIZES.map(([k, l]) => <Link key={k} className="mx-pill" href={href({ size: f.size === k ? undefined : k })} aria-current={f.size === k ? "true" : undefined}>{l}</Link>)}
          </section>
          <section>
            <h3>Show</h3>
            <Link className="ck" href={href({ photos: f.photos ? undefined : "1" })} aria-current={f.photos ? "true" : undefined}>Lots with photos<span>{count((l) => l.photos.length > 0)}</span></Link>
          </section>
        </aside>

        <div className="mx-main">
          <div className="mx-top">
            <h1>{lots.length} {lots.length === 1 ? "lot" : "lots"}{f.q ? <> for <b>&ldquo;{f.q}&rdquo;</b></> : null}<span>{kg(totalKg)} available</span></h1>
            <nav className="mx-sort" aria-label="Sort">
              {SORTS.map(([k, l]) => <Link key={k} href={href({ sort: k === "new" ? undefined : k })} aria-current={(f.sort ?? "new") === k ? "page" : undefined}>{l}</Link>)}
            </nav>
          </div>
          {active.length > 0 && (
            <div className="mx-active">
              {active.map(([label, key]) => <Link key={key} href={href({ [key]: undefined, ...(key === "cat" ? { m: undefined } : {}) })}>{label}<span aria-hidden="true">×</span><span className="sr-only">Remove filter</span></Link>)}
            </div>
          )}

          <div className="mx-grid">
            {lots.map((l) => {
              const t = tint(`${l.category} ${l.material}`);
              const mine = myOrg && l.seller_org_id === myOrg;
              const my = offers?.get(l.id);
              const best = l.ask_cents_per_kg != null && cheapest.get(l.material_id) === l.ask_cents_per_kg && all.filter((x) => x.material_id === l.material_id).length > 1;
              return (
                <Link key={l.id} href={`${base}/${l.id}`} className={`mx-card${mine ? " mine" : ""}`}>
                  <div className="mx-img" style={{ background: t.bg, color: t.fg }}>
                    {l.photos[0]
                      ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl(l.photos[0])} alt={`${l.material} from ${l.seller}`} loading="lazy" />
                      : stockPhoto(l.material_code, l.category)
                        ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stockPhoto(l.material_code, l.category)!} alt={`Example photo of ${l.material}`} loading="lazy" /><em className="mx-stock">Example photo</em></>
                        : <span className="mx-ph"><b>{l.material_code}</b><span>{l.category}</span></span>}
                    {mine ? <em className="mx-tag mine">Your lot</em> : best ? <em className="mx-tag">Best price</em> : null}
                    {l.photos.length > 1 && <em className="mx-count">{l.photos.length} photos</em>}
                  </div>
                  <div className="mx-info">
                    <div className="mx-price">{l.ask_cents_per_kg ? <><b>{kesPerKg(l.ask_cents_per_kg).replace("/kg", "")}</b><span>/kg</span></> : <b className="open">Open to offers</b>}</div>
                    <h2>{l.material}</h2>
                    <p className="mx-seller">{l.seller}<i className="mx-check" title="Verified on MatXchange" /></p>
                    <div className="mx-meta">
                      <span>{kg(l.weight_kg)}</span>
                      <span>{l.ward ?? l.county ?? "Kenya"}</span>
                      <span>{ago(l.listed_at)}</span>
                    </div>
                    {my && <p className={`mx-mine ${my.status}`}>Your offer {kesPerKg(my.cents_per_kg)} · {my.status}</p>}
                  </div>
                  {mode === "buyer" && !mine && <span className="mx-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>}
                </Link>
              );
            })}
          </div>
          {!lots.length && <div className="card empty">No lots match these filters. <Link href={base}>See all lots</Link>.</div>}
        </div>
      </div>
    </div>
  );
}
