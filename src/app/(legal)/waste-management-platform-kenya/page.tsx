import type { Metadata } from "next";
import Link from "next/link";

const SITE = "https://matxchange.co.ke";
const PATH = "/waste-management-platform-kenya";

export const metadata: Metadata = {
  title: "Waste management and recycling platform for Kenya",
  description:
    "MatXchange is a waste management and traceability platform built in Kenya: weigh-ins with digital scales, mobile money payouts to collectors, truck tracking, buyer marketplace and EPR reports for producers.",
  alternates: { canonical: PATH },
  openGraph: { url: `${SITE}${PATH}`, title: "Waste management and recycling platform for Kenya · MatXchange" },
};

const ROLES: [string, string, string[]][] = [
  ["Recycling yards and aggregators", "Run the yard from one screen.", [
    "Weigh-in with a USB or digital scale that fills the weight in for you",
    "Price lists per material, with the amount to pay worked out live",
    "Printed and shared receipts (PDF, WhatsApp, SMS, email)",
    "Stock and batches by material, ready to sell",
  ]],
  ["Waste collectors and pickers", "Get paid fairly and see where to sell.", [
    "Mobile money payout to your phone when your load is weighed",
    "Every receipt saved in your account",
    "A map of buyers near you, what they buy and how they pay",
  ]],
  ["Recyclers and buyers", "Buy verified material with a paper trail.", [
    "Marketplace of graded lots with photos and weights",
    "Each lot traced back to the yard and the collectors who brought it",
    "Delivery trucks tracked live on a map",
  ]],
  ["Producers and PROs", "Meet Extended Producer Responsibility duties with evidence.", [
    "EPR credits backed by weighed, delivered tonnage",
    "Reports tied to receipts, ready for NEMA under the Sustainable Waste Management Act, 2022",
  ]],
  ["Waste collection companies", "Run trucks, drivers and clients.", [
    "Fleet records: fuel, maintenance, insurance and inspection reminders",
    "Driver app for trips, fuel logs and issue reports",
    "Client list for apartments, businesses, schools and places of worship, with invoices",
  ]],
  ["Counties and NEMA", "See what is collected and recycled, where.", [
    "Read-only dashboards of tonnage by material and area",
    "Citizen reports of illegal dumping, routed to the right team",
  ]],
];

const FAQ: [string, string][] = [
  ["What is the best platform to track waste in Kenya?", "MatXchange tracks waste from the collector to the recycler in one system: every load is weighed, priced, paid by mobile money and recorded with a receipt, so yards, recyclers, producers and regulators all see the same verified numbers."],
  ["Does MatXchange work for small recycling yards?", "Yes. A yard can start with a phone or laptop and a scale. Digital scales with a USB or serial cable are read automatically; any other scale can be typed in."],
  ["How do collectors get paid?", "Yards pay collectors by mobile money from the weigh-in screen. The collector gets the money and a receipt on their phone."],
  ["Can MatXchange help with EPR compliance in Kenya?", "Yes. Producers and PROs get EPR credits and reports backed by weighed, delivered tonnage, with each kilogram traceable to a receipt."],
  ["Which materials are supported?", "PET, HDPE, PP and LDPE plastics, cardboard and white paper, metals including copper, aluminium and steel scrap, glass, Tetra Pak and e-waste. Yards can set their own prices for each."],
  ["Where is MatXchange available?", "Across Kenya. The team is based in Nairobi and works with yards, collectors and recyclers in any county."],
];

export default function PlatformKenya() {
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": `${SITE}${PATH}`, url: `${SITE}${PATH}`, name: "Waste management and recycling platform for Kenya", inLanguage: "en-KE", about: { "@id": `${SITE}/#org` } },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "MatXchange", item: SITE },
        { "@type": "ListItem", position: 2, name: "Waste management platform for Kenya", item: `${SITE}${PATH}` },
      ] },
    ],
  };
  return (
    <article className="legal-doc help-doc">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1>Waste management and recycling platform for Kenya</h1>
      <p className="legal-date">Platform overview</p>
      <div className="legal-summary">
        <p>
          MatXchange is a waste traceability platform built in Nairobi for Kenya&apos;s recycling chain. Yards weigh and pay for
          material, collectors are paid by mobile money, trucks are tracked to the recycler, and producers get EPR evidence backed by
          real weights. One record follows every kilogram from the street to the factory.
        </p>
      </div>

      <h2>How it works</h2>
      <ol>
        <li><b>Weigh.</b> A collector brings material to a yard. The scale reading goes straight into MatXchange.</li>
        <li><b>Pay.</b> The yard pays by mobile money and a receipt is printed or sent to the collector&apos;s phone.</li>
        <li><b>Sell.</b> Material is grouped into batches and listed for recyclers on the marketplace.</li>
        <li><b>Deliver.</b> The truck is tracked live until the recycler confirms the delivered weight.</li>
        <li><b>Prove.</b> Delivered tonnage becomes EPR credits and reports for producers and NEMA.</li>
      </ol>

      <h2>Who it&apos;s for</h2>
      <div className="help-grid">
        {ROLES.map(([t, lead, items]) => (
          <section key={t} className="help-card">
            <h3>{t}</h3>
            <p className="help-who">{lead}</p>
            <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        ))}
      </div>

      <h2>Why it matters in Kenya</h2>
      <p>
        Most recyclable material in Kenya is collected by informal waste pickers and passes through small yards before it
        reaches a recycler. Weights, prices and payments are usually kept on paper, so no one can show where material came
        from or how much was recovered. The Sustainable Waste Management Act, 2022 and Extended Producer Responsibility rules
        now ask producers to prove it. MatXchange turns each weigh-in into that proof while paying collectors faster.
      </p>

      <h2>Questions</h2>
      {FAQ.map(([q, a]) => (
        <section key={q}>
          <h3>{q}</h3>
          <p>{a}</p>
        </section>
      ))}

      <h2>Get started</h2>
      <p>
        <Link href="/signup">Create a free account</Link>, read <Link href="/help/roles">which role fits you</Link>, or email{" "}
        <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a> to set up your yard with our team.
      </p>
    </article>
  );
}
