import Link from "next/link";
import { kesPerKg, kg } from "@/lib/format";
import { ago, photoUrl, stockPhoto, tint, type MarketLot } from "./data";

export type Journey = {
  receipts: number; collectors: number; kg: number; paid_cents: number; first: string | null; last: string | null;
  days: { day: string; kg: number; receipts: number }[] | null;
  opened_at: string | null; closed_at: string | null; listed_at: string | null; verified_at: string | null; evidence_hash: string | null;
};
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "—");

// One lot: photos, price, seller, and the journey of its material from collectors to this listing.
export default function LotDetail({ l, j, base, actions, mine }: { l: MarketLot; j: Journey | null; base: string; actions?: React.ReactNode; mine?: boolean }) {
  const t = tint(`${l.category} ${l.material}`);
  const value = l.ask_cents_per_kg ? (Number(l.ask_cents_per_kg) * Number(l.weight_kg)) / 100 : null;
  const days = j?.days ?? [];
  const peak = Math.max(1, ...days.map((x) => Number(x.kg)));
  const co2 = l.co2e_kg_per_kg ? Number(l.co2e_kg_per_kg) * Number(l.weight_kg) : null;
  return (
    <div className="lx">
      <div className="crumbs"><Link href={base}>Marketplace</Link><span>›</span><Link href={`${base}?cat=${encodeURIComponent(l.category)}`}>{l.category}</Link><span>›</span><span>{l.code}</span></div>
      <div className="lx-top">
        <div className="lx-gallery">
          <div className="lx-main" style={{ background: t.bg, color: t.fg }}>
            {l.photos[0]
              ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={photoUrl(l.photos[0])} alt={`${l.material} lot ${l.code}`} />
              : stockPhoto(l.material_code, l.category)
                ? <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={stockPhoto(l.material_code, l.category, 1100)!} alt={`Example photo of ${l.material}`} /><em className="mx-stock">{mine ? "Example photo · add your own photos from Sales & marketplace" : "Example photo · the seller hasn't added photos yet"}</em></>
                : <span className="mx-ph big"><b>{l.material_code}</b><span>{mine ? "Add photos from Sales & marketplace" : "The seller hasn't added photos yet"}</span></span>}
          </div>
          {l.photos.length > 1 && (
            <div className="lx-thumbs">
              {l.photos.map((p, i) => /* eslint-disable-next-line @next/next/no-img-element */ <a key={p} href={photoUrl(p)} target="_blank" rel="noreferrer"><img src={photoUrl(p)} alt={`Photo ${i + 1}`} loading="lazy" /></a>)}
            </div>
          )}
        </div>

        <div className="lx-buy">
          <span className="lx-cat">{l.category} · lot {l.code}</span>
          <h1>{l.material}</h1>
          <p className="mx-seller">{l.seller}<i className="mx-check" title="Verified on MatXchange" /><span className="muted"> · {[l.ward, l.county].filter(Boolean).join(", ")} · listed {ago(l.listed_at)}</span></p>
          <div className="lx-price">{l.ask_cents_per_kg ? <><b>{kesPerKg(l.ask_cents_per_kg).replace("/kg", "")}</b><span>per kg</span></> : <b>Open to offers</b>}</div>
          <dl className="lx-facts">
            <div><dt>Quantity</dt><dd>{kg(l.weight_kg)}</dd></div>
            <div><dt>Lot value</dt><dd>{value != null ? `KES ${Math.round(value).toLocaleString("en-KE")}` : "—"}</dd></div>
            <div><dt>From</dt><dd>{l.collectors} collector{l.collectors === 1 ? "" : "s"}</dd></div>
          </dl>
          {l.description && <p className="lx-desc">{l.description}</p>}
          {actions}
          <a className="lx-jlink" href="#journey">See where this material came from</a>
        </div>
      </div>

      <section className="card lx-journey" id="journey">
        <div className="card-head"><h2>The journey of this lot</h2><span className="spacer" /><span className="muted">from the street to this listing</span></div>
        {j ? (
          <>
            <ol className="lx-steps">
              <li className="done"><b>Collected</b><span>{j.collectors} collector{j.collectors === 1 ? "" : "s"} brought it in over {j.receipts} weigh-in{j.receipts === 1 ? "" : "s"}, {d(j.first)} to {d(j.last)}</span></li>
              <li className="done"><b>Weighed and paid</b><span>{kg(j.kg)} on the yard&apos;s scale. KES {Math.round(Number(j.paid_cents) / 100).toLocaleString("en-KE")} paid to collectors on M-Pesa</span></li>
              <li className={j.closed_at ? "done" : ""}><b>Sorted into a lot</b><span>{j.closed_at ? `Closed ${d(j.closed_at)}` : "Still filling"}</span></li>
              <li className={j.listed_at ? "done" : ""}><b>Listed for sale</b><span>{d(j.listed_at)}</span></li>
              <li className={j.verified_at ? "done" : ""}><b>Delivered and verified</b><span>{j.verified_at ? `Verified ${d(j.verified_at)}` : "After you buy it, the recycler confirms the weight at the gate"}</span></li>
            </ol>
            {days.length > 0 && (
              <div className="lx-days" aria-label="Kilos collected per day">
                {days.map((x) => <div key={x.day} title={`${d(x.day)}: ${kg(x.kg)} from ${x.receipts} weigh-ins`}><i style={{ height: `${Math.max(6, (Number(x.kg) / peak) * 100)}%` }} /><span>{new Date(x.day).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}</span></div>)}
              </div>
            )}
            <div className="lx-proof">
              {co2 != null && <div><span>Emissions avoided</span><b>{(co2 / 1000).toFixed(1)} t CO₂e</b></div>}
              <div><span>Weigh-in receipts</span><b>{j.receipts}</b></div>
              <div><span>Evidence fingerprint</span><code>{j.evidence_hash ? `${j.evidence_hash.slice(0, 16)}…` : "Created at delivery"}</code></div>
            </div>
            <p className="muted lx-note">Collector names and phone numbers stay private. Every kilo links to a signed weigh-in receipt, and the full record goes to the buyer with the EPR certificate.</p>
          </>
        ) : <p className="muted">The journey shows once the lot has weigh-ins.</p>}
      </section>
    </div>
  );
}
