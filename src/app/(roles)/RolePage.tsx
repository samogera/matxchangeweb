import Link from "next/link";
import RoleFooter from "./Footer";
import { ROLE_ICON } from "@/lib/roles";

export type Role = {
  slug: string; icon: string; tag: string; h1: string; lede: string; cta: string; signup: string; img?: string; alt?: string;
  featsTitle: string; feats: [string, string][]; stepsTitle: string; steps: [string, string][]; faqTitle: string; faq: [string, string][]; endLine: string;
};

const Arrow = () => <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9" /></svg>;

/** A role's public page: hero, feature cards, the steps on a chalkboard, questions. */
export default function RolePage({ r }: { r: Role }) {
  const url = `https://matxchange.co.ke/${r.slug}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": url, url, name: r.h1, description: r.lede, inLanguage: "en-KE", isPartOf: { "@id": "https://matxchange.co.ke/#site" }, about: { "@id": "https://matxchange.co.ke/#org" } },
      { "@type": "Service", name: `MatXchange for ${r.tag.replace(/^For /, "")}`, serviceType: "Waste traceability software", description: r.lede, url, areaServed: { "@type": "Country", name: "Kenya" },
        provider: { "@type": "Organization", "@id": "https://matxchange.co.ke/#org", name: "MatXchange", url: "https://matxchange.co.ke" },
        audience: { "@type": "BusinessAudience", audienceType: r.tag.replace(/^For /, "") } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://matxchange.co.ke/" },
        { "@type": "ListItem", position: 2, name: r.tag.replace(/^For /, "").replace(/^./, (c) => c.toUpperCase()), item: url } ] },
      { "@type": "FAQPage", mainEntity: r.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="rp-hero">
        <span className="rp-tag">{r.tag}</span>
        <h1>{r.h1}</h1>
        <p>{r.lede}</p>
        <div className="rp-ctas"><Link className="rp-bt" href={r.signup}>{r.cta}</Link><a className="rp-gh" href="#how">How it works</a></div>
      </section>
      {r.img && (
        <div className="rp-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="rp-banner" src={r.img} alt={r.alt ?? ""} width={1200} height={525} fetchPriority="high" />
        </div>
      )}

      <section className="rp-feats rp-wrap">
        <h2 className="rp-h2">{r.featsTitle}</h2>
        <ul className={`rp-fc n${r.feats.length}`} style={{ "--c": r.feats.length === 4 ? 4 : 3 } as React.CSSProperties}>
          {r.feats.map(([t, p], i) => <li key={t} className={`c${i % 6}`}><Arrow /><h3>{t}</h3><p>{p}</p></li>)}
        </ul>
      </section>

      <section id="how" className="rp-wrap">
        <div className="rp-board">
          <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
            <filter id="rp-chalky"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" /></filter>
          </svg>
          <svg className="rp-doodle" viewBox="0 0 24 24" aria-hidden="true"><path d={ROLE_ICON[r.icon]} /></svg>
          <div className="rp-board-in">
            <h2 className="rp-chalk">{r.stepsTitle}</h2>
            <ol className={`rp-sn${r.steps.length === 3 ? " s3" : ""}`}>
              {r.steps.map(([t, p], i) => (
                <li key={t}><span className="n rp-chalk" aria-hidden="true">{i + 1}</span><div className="rp-note"><b><span className="sr-only">Step {i + 1}: </span>{t}</b><span>{p}</span></div></li>
              ))}
            </ol>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="rp-duster" src="/brand/eraser.png" alt="" aria-hidden="true" width={150} height={128} loading="lazy" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="rp-chalkbit" src="/brand/chalk.png" alt="" aria-hidden="true" width={115} height={91} loading="lazy" />
        </div>
      </section>

      <section className="rp-faq">
        <h2>{r.faqTitle}</h2>
        {r.faq.map(([q, a], i) => <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}
        <div className="rp-ask"><div><b>Have another question?</b><span>Our team in Nairobi usually replies within a working day.</span></div><Link className="rp-bt sm lt" href="/#contact">Contact us <span aria-hidden="true">→</span></Link></div>
      </section>
      <RoleFooter line={r.endLine} cta={r.cta} href={r.signup} />
    </>
  );
}
