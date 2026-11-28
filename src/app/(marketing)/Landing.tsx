import Link from "next/link";

const SITE = "https://matxchangeweb.vercel.app";

const STEPS: [string, string][] = [
  ["Weigh", "Collectors drop material at the yard. A signed IoT scale records every kilo against their name."],
  ["Pay", "The collector is paid on M-Pesa within minutes, with an SMS receipt. No cash, no disputes."],
  ["Move", "Batches go to recyclers by truck, tracked live from the yard gate to the recycler's weighbridge."],
  ["Certify", "Delivered tonnage becomes EPR credits producers can file, with evidence back to every receipt."],
];

const ROLES: [string, string][] = [
  ["Yards & aggregators", "Weigh-in, payouts, stock, sales and fleet in one place."],
  ["Collectors", "Instant M-Pesa pay and a record of everything they've earned."],
  ["Recyclers", "Buy verified batches and follow every truck to your gate."],
  ["Producers & PROs", "EPR credits with a full, auditable evidence trail."],
  ["Regulators", "Live waste reports and a map of the whole network."],
  ["Drivers", "One-tap trip updates and GPS from any phone."],
];

export default function Landing({ truck }: { truck: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "MatXchange", url: SITE, logo: `${SITE}/logo.png`, areaServed: "Kenya",
        description: "Waste traceability and recycling marketplace for East Africa." },
      { "@type": "SoftwareApplication", name: "MatXchange", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS",
        offers: { "@type": "Offer", price: "0", priceCurrency: "KES", description: "Pilot plan" } },
    ],
  };
  return (
    <div className="lp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="lp-nav">
        <Link href="/" className="brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={55} height={30} />
          <span className="brand-name">Mat<span>X</span>change</span>
        </Link>
        <nav aria-label="Sections"><a href="#how">How it works</a><a href="#who">Who it's for</a><a href="#trust">Trust</a></nav>
        <Link className="btn" href="/login">Sign in</Link>
      </header>

      <section className="lp-hero">
        <div className="lp-copy">
          <p className="lp-kicker">Waste traceability for Kenya</p>
          <h1>Every kilo, traced from the collector to the recycler.</h1>
          <p className="lp-lead">MatXchange weighs, pays and tracks recyclables across East Africa. Yards pay collectors on M-Pesa in minutes, trucks are tracked live, and producers get EPR credits they can prove.</p>
          <div className="row">
            <Link className="btn accent big-cta" href="/login">Get started</Link>
            <a className="btn secondary big-cta" href="mailto:hello@matxchange.africa?subject=MatXchange%20demo">Book a demo</a>
          </div>
        </div>
        <div className="lp-visual" aria-hidden="true">
          <div className="lp-truck">{truck}</div>
          <div className="float f1"><span>Paid on M-Pesa</span><b>KES 445</b><small>Receipt RC-2611-000184</small></div>
          <div className="float f2"><span>On the road</span><b>KDA 123X</b><small>Kariobangi → Ruaraka · 2,460 kg</small></div>
          <div className="float f3"><span>EPR certificate</span><b>308.5 kg PET</b><small>Verified at the recycler&apos;s gate</small></div>
        </div>
      </section>

      <section className="lp-band" aria-label="What MatXchange does">
        <div><b>Minutes</b><span>from weigh-in to M-Pesa</span></div>
        <div><b>Live</b><span>GPS on every truck</span></div>
        <div><b>One</b><span>credit per verified kilo</span></div>
        <div><b>Every</b><span>change kept in an audit log</span></div>
      </section>

      <section className="lp-sec" id="how">
        <h2>How it works</h2>
        <ol className="lp-steps">
          {STEPS.map(([t, d], i) => <li key={t}><span className="n">{i + 1}</span><h3>{t}</h3><p>{d}</p></li>)}
        </ol>
      </section>

      <section className="lp-sec" id="who">
        <h2>One platform, a screen for everyone</h2>
        <div className="lp-roles">{ROLES.map(([t, d]) => <div key={t} className="card"><h3>{t}</h3><p>{d}</p></div>)}</div>
      </section>

      <section className="lp-sec lp-trust" id="trust">
        <div>
          <h2>Built to be trusted</h2>
          <p>Prices come from the yard, never from the phone. Scale readings are signed and used once. Payouts above a limit need a second person. Every receipt, payout and credit is written to an append-only log that auditors and NEMA can read.</p>
        </div>
        <Link className="btn" href="/login">Sign in to MatXchange</Link>
      </section>

      <footer className="lp-foot">
        <span>© {new Date().getFullYear()} MatXchange · Nairobi, Kenya</span>
        <span><Link href="/login">Sign in</Link> · <Link href="/reports/new">Report waste</Link></span>
      </footer>
    </div>
  );
}
