"use client";
import { useState } from "react";
import LiveMap, { type MapPlace } from "@/components/LiveMap";

export type Place = { org_id: string; name: string; kind: string; county: string | null; phone: string | null; site: string | null; ward: string | null; lat: number | null; lng: number | null; prices: { material: string; cents: number }[]; pays_with: string[]; open_hours: string | null };
const PAY: Record<string, string> = { mpesa: "M-Pesa", airtel: "Airtel Money", bank: "Bank", card: "Card" };
const kes = (c: number) => `KES ${(c / 100).toLocaleString("en-KE", { maximumFractionDigits: 1 })}`;

/** Buyers on a map. Tap "Show the way" to see the road from where you are, right here. */
export default function SellBoard({ list, m, best }: { list: Place[]; m?: string; best: number | null }) {
  const [sel, setSel] = useState<string | null>(null);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const price = (p: Place) => (m ? p.prices.find((x) => x.material === m)?.cents ?? null : null);
  const target = list.find((p) => p.org_id === sel);
  const places: MapPlace[] = list.filter((p) => p.lat != null && p.lng != null && (!sel || p.org_id === sel))
    .map((p) => ({ lat: Number(p.lat), lng: Number(p.lng), label: `${p.name}${price(p) ? ` · ${kes(price(p)!)}/kg` : ""}`, kind: p.org_id === sel ? "destination" : "yard" }));
  if (me && sel) places.push({ lat: me[0], lng: me[1], label: "You are here", kind: "origin" });
  const planned: [number, number][] = me && target?.lat != null ? [me, [Number(target.lat), Number(target.lng)]] : [];

  const showWay = (p: Place) => {
    setSel(p.org_id); setMsg(null);
    document.getElementById("sell-map")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (me) return;
    if (!navigator.geolocation) { setMsg("This phone can't share location. Use Directions to open Google Maps."); return; }
    setMsg("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (g) => { setMe([g.coords.latitude, g.coords.longitude]); setMsg(null); },
      () => setMsg("Turn on location to see the road from where you are. The yard is pinned on the map."),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  return (
    <>
      <section className="card sb-map" id="sell-map">
        {target && (
          <div className="sb-route">
            <div><b>{target.name}</b><span>{[target.ward, target.open_hours].filter(Boolean).join(" · ")}</span></div>
            {target.lat != null && <a className="btn sm" href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`} target="_blank" rel="noreferrer">Open in Google Maps</a>}
            <button type="button" className="secondary sm" onClick={() => setSel(null)}>Show all buyers</button>
          </div>
        )}
        <LiveMap places={places} planned={planned} height={380} live={false} />
        <p className="sb-help">{msg ?? (target ? (me ? "The blue line is the road from you to the yard, with the time it takes by car." : "") : "Tap Show the way on any buyer to see the road from where you are.")}</p>
      </section>
      <div className="sell-grid">
        {list.map((p) => {
          const here = price(p);
          return (
            <article key={p.org_id} className={`sell${p.org_id === sel ? " on" : ""}`}>
              <header>
                <div>
                  <h2>{p.name}</h2>
                  <p className="muted">{p.kind === "aggregator" ? "Aggregator" : "Recovery yard"} · {[p.ward, p.county].filter(Boolean).join(", ") || "Kenya"}</p>
                </div>
                {here != null && <span className={`sell-price${here === best ? " best" : ""}`}>{kes(here)}/kg{here === best && <em>Best price</em>}</span>}
              </header>
              <div className="sb-facts">
                <span>Pays by {p.pays_with.length ? p.pays_with.map((x) => PAY[x] ?? x).join(", ") : "cash"}</span>
                {p.open_hours && <span>{p.open_hours}</span>}
              </div>
              <ul className="sell-prices">
                {p.prices.slice(0, 6).map((x) => (
                  <li key={x.material} className={x.material === m ? "on" : undefined}><span>{x.material}</span><b>{kes(x.cents)}/kg</b></li>
                ))}
                {!p.prices.length && <li className="muted">No prices listed yet. Call to ask.</li>}
              </ul>
              <div className="sell-actions">
                {p.lat != null && <button type="button" onClick={() => showWay(p)}>Show the way</button>}
                {p.phone && <a className="btn secondary" href={`tel:+${p.phone.replace(/\D/g, "")}`}>Call</a>}
              </div>
            </article>
          );
        })}
        {!list.length && <div className="card empty">No buyers listed for this material yet.</div>}
      </div>
    </>
  );
}
