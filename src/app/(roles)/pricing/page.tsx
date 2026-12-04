import type { Metadata } from "next";
import Link from "next/link";
import RoleFooter from "../Footer";

export const metadata: Metadata = {
  title: "Pricing: MatXchange plans for yards, recyclers and producers",
  description: "Starter, Growth and Enterprise plans for MatXchange, quoted to your size and paid online by card or mobile money. Free for collectors.",
  alternates: { canonical: "/pricing" },
  openGraph: { type: "website", title: "Pricing | MatXchange", description: "Starter, Growth and Enterprise plans for MatXchange, quoted to your size and paid online by card or mobile money. Free for collectors.", url: "https://matxchange.co.ke/pricing", siteName: "MatXchange", locale: "en_KE" },
  twitter: { card: "summary_large_image", title: "Pricing | MatXchange", description: "Plans quoted to your size, paid by card or mobile money. Free for collectors." },
};

const Tick = () => <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const PLANS: { name: string; who: string; items: string[]; cta: string; href: string; hot?: boolean }[] = [
  { name: "Starter", who: "One yard or site getting started with digital weigh-ins and payouts.", items: ["Weigh-ins and receipts", "Collector payouts to mobile money", "Stock, batches and marketplace", "Up to 5 team members"], cta: "Request Starter", href: "/signup" },
  { name: "Growth", who: "Several sites, a fleet and a bigger team.", items: ["Everything in Starter", "Fleet, trips and live tracking", "Client invoices with pay links", "Performance reports for boards and donors"], cta: "Request Growth", href: "/signup", hot: true },
  { name: "Enterprise", who: "Recyclers, producers, PROs and large networks.", items: ["Everything in Growth", "EPR credits and certificates", "Several sites under one account", "Onboarding and support for your team"], cta: "Talk to us", href: "/#contact" },
];
const FAQ: [string, string][] = [
  ["Why isn't there a price on the page?", "Yards, recyclers and producers vary a lot in size. We quote each one so you only pay for what you use."],
  ["How do I pay?", "By card or mobile money through the invoice's pay link, or by bank transfer using the details on the invoice."],
  ["Can I change my plan later?", "Yes. Request a different plan from your account under Plan & billing and we'll send an updated invoice."],
  ["Can I get a refund?", "Yes. New paid plans can be refunded within 7 days. See the refund policy for the details."],
];

export default function Pricing() {
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://matxchange.co.ke/" },
        { "@type": "ListItem", position: 2, name: "Pricing", item: "https://matxchange.co.ke/pricing" } ] },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="rp-hero">
        <h1 style={{ fontWeight: 700 }}>Choose your plan</h1>
        <p>Tell us your size and we&apos;ll send a quote you can pay online by card or mobile money. Already on MatXchange? Request a plan under Plan &amp; billing in your account.</p>
      </section>
      <section className="rp-wrap">
        <div className="rp-plans">
          {PLANS.map((p) => (
            <div key={p.name} className={`rp-plan${p.hot ? " hot" : ""}`}>
              <div className="rp-plan-tab"><b>{p.name}</b>{p.hot && <span>Most yards pick this</span>}</div>
              <div className="rp-plan-body">
                <p>{p.who}</p>
                <div className="rp-price"><div><b>On request</b><small>Quoted to your size</small></div><Link className={`rp-bt sm${p.hot ? "" : " ghost"}`} href={p.href}>{p.cta}</Link></div>
                <ul>{p.items.map((x) => <li key={x}><Tick />{x}</li>)}</ul>
              </div>
            </div>
          ))}
        </div>
        <p style={{ margin: "40px 0 0", textAlign: "center", fontSize: 16 }}>Collecting recyclables? MatXchange is free for collectors. <Link href="/collectors" style={{ fontWeight: 700 }}>See what you can do</Link></p>
        <p style={{ margin: "10px 0 0", textAlign: "center", color: "var(--muted)", fontSize: 14 }}>Card and mobile money payments are processed by Paystack. Paystack&apos;s standard fees apply and are shown on each payment.</p>
      </section>
      <section className="rp-faq">
        <h2>Pricing questions</h2>
        {FAQ.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}
        <div className="rp-ask"><div><b>Have another question?</b><span>Our team in Nairobi usually replies within a working day.</span></div><Link className="rp-bt sm lt" href="/#contact">Contact us <span aria-hidden="true">→</span></Link></div>
      </section>
      <RoleFooter line="Get a plan that fits your operation." cta="Request a plan" href="/signup" />
    </>
  );
}
