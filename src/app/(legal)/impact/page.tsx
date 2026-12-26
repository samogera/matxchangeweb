import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import LegalDoc from "@/components/legal/LegalDoc";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Totals } from "@/lib/openData";
import { PILOT } from "@/lib/pilot";

export const revalidate = 600;
export const metadata: Metadata = {
  title: "Impact: how MatXchange measures change",
  description: "The informal waste-picker problem in Kenya, the SDGs MatXchange serves, and exactly how we measure kilograms recycled, collector income and CO₂e avoided.",
  alternates: { canonical: "/impact" },
};

type Mat = { code: string; name: string; category: string | null; co2e_kg_per_kg: number | null };
const n = (v: number, d = 0) => Number(v).toLocaleString("en-KE", { maximumFractionDigits: d });

export default async function Impact() {
  const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const [{ data: t }, { data: mats }] = await Promise.all([db.rpc("open_data_totals"), db.rpc("open_data_materials")]);
  const tot = ((t ?? []) as Totals[])[0];
  const live = !PILOT && tot && Number(tot.kg) > 0;
  const ms = (mats ?? []) as Mat[];

  return (
    <LegalDoc title="Impact" updated="8 December 2026"
      summary={<p>MatXchange exists so that the people who do Kenya&apos;s recycling get a fair, recorded price for every kilo, and so that the country can see how much material is actually recovered. This page explains what we measure, how, and where the numbers come from.</p>}
      sections={[
        { id: "live", h: "So far on MatXchange", body: live ? (
          <>
            <ul className="impact-nums">
              <li><b>{n(tot.kg)} kg</b><span>recyclables weighed and recorded</span></li>
              <li><b>{n(tot.collectors)}</b><span>collectors paid</span></li>
              <li><b>KES {n(tot.kes_paid)}</b><span>paid to collectors for material</span></li>
              <li><b>{n(tot.co2e_avoided_kg)} kg</b><span>CO₂e avoided (estimate)</span></li>
              <li><b>{n(tot.materials)}</b><span>kinds of material</span></li>
              {tot.avg_monthly_kes_per_collector != null && <li><b>KES {n(tot.avg_monthly_kes_per_collector)}</b><span>average a collector earns per month on MatXchange</span></li>}
            </ul>
            <p className="muted">Live from real organizations only (demonstration accounts are excluded), {tot.since ? `since ${new Date(tot.since).toLocaleDateString("en-KE", { month: "long", year: "numeric" })}` : ""}. Download: <a href="/api/open-data/totals.csv">totals CSV</a> · <a href="/api/open-data/tonnage.csv">tonnage by month, county and material</a>.</p>
          </>
        ) : (
          <p>MatXchange is in a demo and pilot stage and not live yet, so there are no MatXchange figures to report. Any numbers you see in a demo are examples. Real totals will be published here once real weigh-ins are recorded. Until then, the context is national: Kenya generates around 22,000 tonnes of waste a day and recycles only about 4% of it (Kenya Investment Authority, Waste Management &amp; Circular Economy Investment Prospectus, 2026).</p>
        ) },
        { id: "problem", h: "The problem", body: (
          <>
            <p>Most of Kenya&apos;s recyclables are picked from streets and dumpsites by informal collectors, then sold by the kilo to scrap yards. Most of these sales have no receipt and no posted price. Collectors can&apos;t prove what they earn, so they can&apos;t get credit or show their work has value. Yards can&apos;t prove where material came from, so formal recyclers and brands hesitate to buy from them. And producers who must now meet Extended Producer Responsibility (EPR) duties under the Sustainable Waste Management Act, 2022 have no reliable evidence of what was really recovered.</p>
            <p>MatXchange gives every kilogram a weighed, timestamped record with photos and location, pays the collector to their phone, and carries that record through every batch to the recycler.</p>
          </>) },
        { id: "measure", h: "What we measure and how", body: (
          <ul>
            <li><b>Kilograms recycled, by material and county:</b> the weight on each posted receipt line at a yard, from a signed scale reading or a manual entry (manual weights are flagged). Reversed receipts don&apos;t count.</li>
            <li><b>Collectors reached:</b> distinct collectors with at least one posted receipt.</li>
            <li><b>Money to collectors:</b> the total of posted receipts, at the yard&apos;s posted price list. The browser can&apos;t change a price.</li>
            <li><b>Collector income over time:</b> each collector&apos;s earnings per month. We report the average monthly earnings, and the change for collectors who have used MatXchange for at least three months, once there are enough of them to say something honest.</li>
            <li><b>Fair pay:</b> earnings broken down by gender where collectors choose to share it.</li>
            <li><b>Material reaching recyclers:</b> kilograms in batches confirmed delivered and verified by the buying recycler.</li>
            <li><b>CO₂e avoided:</b> kilograms of each material multiplied by that material&apos;s factor (below).</li>
          </ul>) },
        { id: "co2e", h: "How we calculate CO₂e avoided", body: (
          <>
            <p>For each material, we multiply the kilograms recorded by an emissions factor: the kilograms of CO₂-equivalent avoided when one kilogram is recycled instead of dumped, compared with making the same material new. The factors are conservative estimates based on published life-cycle data, such as the US EPA Waste Reduction Model (WARM). We publish every factor in use, and we&apos;ll update them as Kenya-specific data becomes available. These are estimates for reporting impact, not certified carbon credits.</p>
            <div className="scroll">
              <table>
                <thead><tr><th>Material</th><th>Category</th><th>kg CO₂e avoided per kg</th></tr></thead>
                <tbody>{ms.map((m) => <tr key={m.code}><td>{m.name}</td><td>{m.category ?? ""}</td><td>{m.co2e_kg_per_kg ?? "–"}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="muted">Also as <a href="/api/open-data/materials.csv">CSV</a>.</p>
          </>) },
        { id: "sdg", h: "The Sustainable Development Goals we serve", body: (
          <ul>
            <li><b>SDG 8, decent work:</b> weighed receipts, posted prices and mobile money payments formalize collectors&apos; work and build a financial record (targets 8.3, 8.5, 8.10).</li>
            <li><b>SDG 12, responsible consumption and production:</b> every kilogram traced from collection to recycling, and EPR evidence for producers (12.4, 12.5, 12.6).</li>
            <li><b>SDG 13, climate action:</b> CO₂e avoided by recycling, measured and published (13.2).</li>
            <li>Also SDG 11.6 (municipal waste in counties) and SDG 17.18 (open data).</li>
          </ul>) },
        { id: "evidence", h: "Why you can trust the numbers", body: (
          <p>Records are tamper-evident: scale readings are signed, posted receipts can only be reversed, never edited, batches and EPR certificates carry SHA-256 evidence hashes, and every change is written to an append-only activity log. The data behind this page is <Link href="/open-source">open</Link>, so anyone can check it.</p>) },
      ]} />
  );
}
