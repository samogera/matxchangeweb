"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";
import "./landing.css";
import { FAQ } from "./faq";

const SITE = "https://matxchange.co.ke";

const SOLUTIONS = [
  { title: "Collectors", href: "/collectors", img: "/brand/sol-collector.webp", alt: "Waste collector carrying bags of sorted recyclables through a city street",
    text: "Log every kilogram you collect, build a verified track record, and get paid instantly by mobile money, no middlemen, no waiting." },
  { title: "Aggregators", href: "/yards", img: "/brand/sol-aggregator.webp", alt: "Aggregator moving a bulk bag of recyclables at night",
    text: "Coordinate collection routes, consolidate volumes, and hand recyclers fully transparent, auditable records, every batch traceable to its source." },
  { title: "Recyclers", href: "/recyclers", img: "/brand/sol-recycler.webp", alt: "Sorted cardboard at a recycling-only collection point",
    text: "Secure a steady, verified supply of sorted material and follow every truck from the yard to your gate." },
  { title: "Organizations", href: "/producers", img: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=640&q=65", alt: "Team reviewing sustainability data together in a bright office",
    text: "Make data-driven ESG decisions, meet EPR obligations, and demonstrate verified impact with audit-ready circular-economy data." },
];

const STEPS = [
  { n: "01", t: "Trace", d: "Every kilogram is logged at the point of collection, weighed, photographed, and recorded.", tone: "amber",
    icon: <><path d="M12 3l7 4v6c0 4-3 6.5-7 8-4-1.5-7-4-7-8V7z" /><path d="M9.5 12l1.8 1.8L15 10" /></> },
  { n: "02", t: "Connect", d: "Collectors, aggregators, recyclers and producers link up, mobile money pays out the moment a transaction confirms.", tone: "green",
    icon: <><circle cx="6" cy="7" r="2.4" /><circle cx="18" cy="7" r="2.4" /><circle cx="12" cy="18" r="2.4" /><path d="M8 8.2l3 8M16 8.2l-3 8M8.4 7h7.2" /></> },
  { n: "03", t: "Verify", d: "Every kilo keeps its weigh-in, photo and location on record, so anyone can audit it.", tone: "amber",
    icon: <><path d="M12 3l6 2.5v5c0 3.5-2.5 5.8-6 7-3.5-1.2-6-3.5-6-7v-5z" /><path d="M12 8v4l2.5 1.5" /></> },
  { n: "04", t: "Measure", d: "Live dashboards show kilograms by material, collectors paid, money paid out and CO₂e avoided.", tone: "mint",
    icon: <path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7" /> },
];

const ABOUT = [
  ["Our Mission", "A transparent, inclusive system where every collector is recognized, every kilogram counted, every payment instant, and every impact verified.", "green"],
  ["The Problem", "Millions of informal waste pickers work with no formal records, no reliable payment, and no proof of impact, while recyclers lack supply-chain visibility.", "amber"],
  ["Our Vision", "A Kenya where every recycled product carries a verified story, and circular-economy data drives real investment and policy.", "green"],
];



const PARTNERS = [
  { k: "gallant" },
  { k: "tef", src: "/brand/partner-tef.webp", alt: "The Tony Elumelu Foundation", h: 44, w: 84 },
  { k: "kawr", src: "/brand/partner-kawr.webp", alt: "KAWR", h: 50, w: 56 },
];

// Hand-drawn style scenes for mission, problem and vision. A turbulence filter gives the ink a sketched wobble.
const Ink = ({ id }: { id: string }) => (
  <defs>
    <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
      <feDisplacementMap in="SourceGraphic" scale="2.4" />
    </filter>
  </defs>
);
const ART = [
  // Mission: a collector carrying a full sack, paid by mobile money the moment it's weighed
  <svg key="m" viewBox="0 0 260 180" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <Ink id="ink-m" />
    <g filter="url(#ink-m)">
      <ellipse cx="108" cy="160" rx="70" ry="5" fill="currentColor" fillOpacity=".07" stroke="none" />
      <path d="M22 160h214" />
      {/* sack */}
      <path d="M50 70c-16 12-20 44-8 64 10 16 38 14 46-4 8-20 2-48-12-60-8-6-18-6-26 0z" className="is" />
      <path d="M58 70c4-8 14-10 20-2" /><path d="M64 66l4-8 6 6" />
      <path d="M56 98c6 4 14 4 22 0M52 116c8 5 18 5 28 0" opacity=".5" />
      <rect x="60" y="48" width="9" height="20" rx="3" transform="rotate(-14 64 58)" className="ip" /><path d="M61 47l1-5h5l1 5" transform="rotate(-14 64 58)" />
      <rect x="72" y="50" width="8" height="18" rx="3" transform="rotate(12 76 59)" fill="#8FC79A" />
      {/* person */}
      <circle cx="108" cy="50" r="11" className="ip" /><circle cx="101" cy="40" r="5.5" fill="currentColor" />
      <path d="M104 52h.1M111 52h.1" strokeWidth="2.4" /><path d="M106 57c1.5 1.2 3.5 1.2 5 0" />
      <path d="M86 70c6-6 14-8 22-6" />
      <path d="M108 61c-4 10-6 24-4 44" />
      <path d="M106 70c-10 2-18 2-24 0" />
      <path d="M107 72l14 12 12-6" />
      <rect x="130" y="66" width="12" height="20" rx="2.5" className="ip" transform="rotate(-12 136 76)" />
      <path d="M104 105l-8 22-6 22h-8" /><path d="M104 105l14 20 4 24h9" />
      <path d="M72 150h-10M76 142h-12" opacity=".45" />
      {/* payment bubble */}
      <path d="M156 28h70a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10h-52l-12 10 2-10h-8a10 10 0 0 1-10-10V38a10 10 0 0 1 10-10z" fill="#5F8A5A" stroke="currentColor" />
      <circle cx="166" cy="50" r="8" fill="#FBF9F5" stroke="none" /><path d="M162 50l3 3 5-6" stroke="#5F8A5A" strokeWidth="2.2" />
      <path d="M182 44h36M182 56h24" stroke="#FBF9F5" strokeWidth="2.6" />
      <path d="M146 92c4-6 6-12 6-18" strokeDasharray="2 5" />
      <path d="M244 30l6-4M246 44h8M240 18l2-7" opacity=".6" />
    </g>
  </svg>,
  // Problem: an unrecorded heap of waste and a records sheet with nothing on it
  <svg key="p" viewBox="0 0 260 180" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <Ink id="ink-p" />
    <g filter="url(#ink-p)">
      <ellipse cx="112" cy="160" rx="96" ry="6" fill="currentColor" fillOpacity=".07" stroke="none" />
      <path d="M14 160h232" />
      <path d="M26 160c6-26 22-40 40-44 8-16 26-24 44-18 14-12 38-10 50 6 18 0 32 14 36 32 8 6 12 14 14 24" className="is" />
      <rect x="52" y="112" width="14" height="34" rx="5" transform="rotate(-30 59 129)" fill="#8FC79A" /><path d="M55 108l1-6h6l1 6" transform="rotate(-30 59 129)" />
      <rect x="92" y="104" width="12" height="30" rx="4" transform="rotate(58 98 119)" className="ip" />
      <path d="M126 112h18v26h-18z" className="ip" /><ellipse cx="135" cy="112" rx="9" ry="3" className="ip" /><path d="M128 122h14" opacity=".5" />
      <path d="M152 132c4-8 14-10 20-4s4 14-4 16-18-4-16-12z" className="ip" /><path d="M158 132l8 4M162 128l-2 10" opacity=".6" />
      <path d="M80 140c6-4 14-4 18 2" /><path d="M176 148c4-6 12-6 16 0" />
      <path d="M70 96c-2-6 0-12 4-14M110 86c0-6 4-10 8-10M150 92c2-6 6-8 10-8" opacity=".5" strokeDasharray="2 4" />
      {/* empty record sheet */}
      <g transform="rotate(8 204 58)">
        <rect x="178" y="22" width="52" height="70" rx="5" className="ip" />
        <rect x="194" y="17" width="20" height="9" rx="3" fill="currentColor" />
        <path d="M188 40h4M188 54h4M188 68h4" /><path d="M198 40h22M198 54h22M198 68h14" strokeDasharray="3 5" opacity=".55" />
      </g>
      <circle cx="232" cy="96" r="15" fill="#F0A940" />
      <path d="M227 91a5 5 0 1 1 7 4.6c-1.4.7-2 1.8-2 3.4M232 104.5v.4" strokeWidth="2.4" />
      <path d="M168 50l-10-4M166 64h-12" opacity=".5" />
    </g>
  </svg>,
  // Vision: verified loads rolling to the recycler, with growth on the horizon
  <svg key="v" viewBox="0 0 260 180" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <Ink id="ink-v" />
    <g filter="url(#ink-v)">
      <circle cx="196" cy="98" r="44" fill="#8FC79A" fillOpacity=".55" stroke="none" />
      <path d="M14 160h232" /><path d="M30 170h20M70 170h20M110 170h20M150 170h20M190 170h20" opacity=".45" />
      {/* recycler */}
      <path d="M176 160v-50l18-10v10l18-10v10l18-10v60" className="ip" />
      <path d="M220 100V70h8v28" className="ip" />
      <path d="M224 70c0-14 10-22 22-20-1 12-10 20-22 20z" fill="#5F8A5A" /><path d="M224 62c-6-10-16-12-24-8 4 9 13 12 24 8z" fill="#5F8A5A" />
      <path d="M186 160v-18h14v18" /><rect x="208" y="128" width="12" height="10" rx="1.5" />
      {/* truck */}
      <path d="M40 104h72v44H40z" className="ip" />
      <path d="M112 118h20l14 14v16h-34z" className="ip" /><path d="M118 122h12l8 9h-20z" />
      <path d="M62 126a10 10 0 0 1 17-6l2-5M90 126a10 10 0 0 1-17 6l-2 5" stroke="#5F8A5A" strokeWidth="2.2" />
      <circle cx="62" cy="150" r="9" fill="currentColor" /><circle cx="62" cy="150" r="3" className="ip" stroke="none" />
      <circle cx="128" cy="150" r="9" fill="currentColor" /><circle cx="128" cy="150" r="3" className="ip" stroke="none" />
      <path d="M14 116h16M8 128h18M18 140h10" opacity=".55" />
      <path d="M150 140l14-2" strokeDasharray="2 5" />
      <path d="M86 70v-10M74 76l-6-6M98 76l6-6" stroke="#F0A940" strokeWidth="2" />
      <path d="M78 96c2-10 14-10 16 0" stroke="#F0A940" strokeWidth="2" />
    </g>
  </svg>,
];

const SOCIAL = [
  { label: "Instagram", href: "https://www.instagram.com/matxchange/", icon: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.7" /><circle cx="17.2" cy="6.8" r=".6" fill="currentColor" /></svg> },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/matxchangeltd", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6.94 8.6H4.4V19.5h2.54V8.6zM5.67 4.4a1.47 1.47 0 1 0 0 2.94 1.47 1.47 0 0 0 0-2.94zM19.6 19.5h-2.53v-5.3c0-1.35-.49-2.27-1.7-2.27-.93 0-1.48.62-1.72 1.22-.09.22-.11.52-.11.82v5.53H11V8.6h2.44v1.5c.35-.55 1.2-1.75 3.03-1.75 2.2 0 3.13 1.44 3.13 3.96v7.19z" /></svg> },
  { label: "X", href: "https://x.com/matxchange", icon: <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M17.53 3h2.97l-6.48 7.4L21.75 21h-6l-4.7-6.13L5.68 21H2.7l6.94-7.93L2.25 3h6.15l4.25 5.6L17.53 3zm-1.05 16.2h1.65L7.6 4.72H5.83L16.48 19.2z" /></svg> },
  { label: "Product Hunt", href: "https://www.producthunt.com/products/matxchange", icon: <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M10 16.5V7.5h3a2.5 2.5 0 0 1 0 5h-3" strokeLinejoin="round" /></svg> },
  { label: "Email", href: "mailto:hello@matxchange.co.ke", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7.5l8 5.5 8-5.5" /></svg> },
];

function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); o.disconnect(); } }, { threshold: 0.12 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, on] as const;
}

// Starts at the real figure, so search engines and AI crawlers (which do not run scripts) read the true
// number; the count-up only plays for people, when the section scrolls into view.
function useCount(target: number, run: boolean) {
  const [v, setV] = useState(target);
  useEffect(() => {
    if (!run) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(target); return; }
    const t0 = performance.now(); let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 1400);
      setV(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, target]);
  return v;
}

const Arrow = ({ up }: { up?: boolean }) => <span aria-hidden="true" className={up ? "mx-arr up" : "mx-arr"}>&#8594;</span>;

export default function Landing() {
  // Live impact totals: shown only once real (non-demo) weigh-ins exist.
  const [live, setLive] = useState<{ kg: number; collectors: number; kes_paid: number; co2e_avoided_kg: number } | null>(null);
  useEffect(() => {
    fetch("/api/open-data/totals.json").then((r) => (r.ok ? r.json() : null)).then((j) => { const t = j?.data?.[0]; if (t && Number(t.kg) > 0) setLive(t); }).catch(() => {});
  }, []);

  // In-page links scroll smoothly and keep the address clean (matxchange.co.ke, not matxchange.co.ke/#how).
  useEffect(() => {
    // Arriving from another page as /#solutions: scroll there once the page has laid out, then tidy the address.
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      const go = () => document.getElementById(id)?.scrollIntoView({ block: "start" });
      requestAnimationFrame(go); setTimeout(go, 350);
      history.replaceState(null, "", location.pathname + location.search);
    }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = a.getAttribute("href")!.slice(1);
      const el = id === "top" ? document.body : document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      if (id === "top") window.scrollTo({ top: 0, behavior: "smooth" });
      else el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (id === "main") (el as HTMLElement).focus?.({ preventScroll: true });
      history.replaceState(null, "", location.pathname + location.search);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const dark = false; // light only, even when the browser forces dark mode
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(1);
  const [heroRef, heroOn] = useReveal<HTMLDivElement>();
  const [solRef, solOn] = useReveal<HTMLDivElement>();
  const [oppRef, oppOn] = useReveal<HTMLDivElement>();
  const [howRef, howOn] = useReveal<HTMLOListElement>();
  const [aboutRef, aboutOn] = useReveal<HTMLDivElement>();
  const waste = useCount(22000, oppOn), recycled = useCount(4, oppOn), biz = useCount(120, oppOn), value = useCount(700, oppOn);

  useEffect(() => {
    // A scroll lock left over from the app's phone menu must never freeze this page.
    document.documentElement.classList.remove("nav-open");
    document.documentElement.style.overflow = ""; document.body.style.overflow = "";
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE}/#org`, name: "Matxchange Ltd", alternateName: "MatXchange", url: SITE, logo: `${SITE}/brand/mx-logo.webp`,
        legalName: "MATXCHANGE LTD", identifier: "PVT-J612D72O", foundingDate: "2025-06-03", email: "hello@matxchange.co.ke", telephone: "+254794984941", areaServed: "KE", address: { "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" },
        sameAs: ["https://www.linkedin.com/company/matxchangeltd", "https://x.com/matxchange", "https://www.instagram.com/matxchange/", "https://www.producthunt.com/products/matxchange", "https://peerpush.com/p/matxchange"] },
      { "@type": "WebSite", "@id": `${SITE}/#site`, url: SITE, name: "MatXchange", publisher: { "@id": `${SITE}/#org` }, inLanguage: "en-KE" },
      { "@type": "SoftwareApplication", name: "MatXchange", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS",
        description: "Waste traceability, mobile money payouts, fleet tracking and EPR credits for Kenya's circular economy.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "KES" }, publisher: { "@id": `${SITE}/#org` } },
      { "@type": "FAQPage", "@id": `${SITE}/#faq`, mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  };

  return (
    <div className={`mx ${dark ? "dark" : ""}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <a className="mx-skip" href="#main">Skip to content</a>

      <div className={`mx-navwrap ${scrolled ? "scrolled" : ""}`}>
        <nav className="mx-nav" aria-label="Main">
          <Link href="/" className="mx-logo" aria-label="Matxchange home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mx-logo-sm.webp" alt="Matxchange" width={46} height={28} />
          </Link>
          <div className="mx-links">
            <a href="#top" className="active"><span className="dot" />Home</a>
            <a href="#how">How It Works</a>
            <a href="#solutions">Solutions</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </div>
          <div className="mx-actions">
            <Link href="/login" className="mx-login">Log In</Link>
            <Link href="/signup" className="mx-btn sm"><span className="d-only">Get Started</span><span className="m-only">Join</span> <Arrow up /></Link>
          </div>
        </nav>
      </div>

      <main id="main">
        <section id="top" className="mx-hero">
          <h1>Traceability for Kenya&apos;s circular economy.</h1>
          <p className="mx-lede">Matxchange connects waste collectors, aggregators, and recyclers on one verifiable system, every kilogram logged, priced, and paid for.</p>
          <div className="mx-ctas">
            <Link href="/signup" className="mx-btn">Get started free <Arrow /></Link>
            <a href="#how" className="mx-textlink">See how it works <Arrow /></a>
          </div>
          <div ref={heroRef} className={`mx-banner reveal ${heroOn ? "on" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/hero-planetb.webp" srcSet="/brand/hero-planetb-640.webp 640w, /brand/hero-planetb.webp 1125w" sizes="(max-width: 900px) 92vw, 560px" alt="Protester holding a hand-painted sign reading There is No Planet B" fetchPriority="high" width={1125} height={750} />
            <div className="mx-banner-shade" />
            <ul className="mx-banner-tags">
              <li><span style={{ background: "#5FBF7A" }} />Tamper-evident records</li>
              <li><span style={{ background: "#F0A940" }} />Instant mobile money payouts</li>
              <li><span style={{ background: "#7FB0E8" }} />Full material traceability</li>
            </ul>
          </div>
        </section>

        <section className="mx-partners" aria-label="Partners">
          <p className="mx-partners-label"><span aria-hidden="true" />Part of Kenya&apos;s circular-economy ecosystem<span aria-hidden="true" /></p>
          <div className="mx-marquee">
            <div className="mx-track">
              {[0, 1].map((r) => PARTNERS.map((p) => (
                <div key={`${r}-${p.k}`} className="mx-partner" aria-hidden={r === 1}>
                  {p.k === "gallant" ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/brand/gallant-lion.webp" alt={r ? "" : "Gallant"} width={35} height={38} style={{ height: 38, width: "auto" }} />
                      <span className="mx-gallant"><b>Gallant</b><small>Corporate services</small></span>
                    </>
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={p.src} alt={r ? "" : p.alt} width={p.w} height={p.h} style={{ height: p.h, width: "auto" }} loading="lazy" decoding="async" />
                  )}
                </div>
              )))}
            </div>
          </div>
        </section>

        <section id="solutions" className="mx-section">
          <h2 className="mx-h2">Built for <span className="green">every stakeholder</span></h2>
          <p className="mx-sub">Matxchange gives every player in Kenya&apos;s waste economy the tools to log, verify, and get paid. Tap a card to see how it works for you.</p>
          <div ref={solRef} className={`mx-sol reveal ${solOn ? "on" : ""}`}>
            {SOLUTIONS.map((s, i) => (
              <Link href={s.href} key={s.title} className={`mx-solcard ${open === i ? "open" : ""}`}
                onClick={(e) => {
                  // Phones and touch screens go straight to the page; on a laptop the first click opens the card and the next one follows the link.
                  const touch = window.matchMedia("(hover: none), (pointer: coarse), (max-width: 920px)").matches;
                  if (!touch && open !== i) { e.preventDefault(); setOpen(i); }
                }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.img} alt={s.alt} loading="lazy" />
                <span className="shade" />
                <span className="body">
                  <span className="head"><span className="t">{s.title}</span><span className="go" aria-hidden="true">&#8599;</span></span>
                  <span className="desc">{s.text}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mx-opp">
          <div className="mx-wrap">
            <h2>Kenya&apos;s waste economy, still mostly untracked</h2>
            <div ref={oppRef} className={`mx-bento reveal ${oppOn ? "on" : ""}`}>
              <div className="tile big">
                <span className="glow" />
                <span className="kicker">Every day</span>
                <div><div className="num amber">{waste.toLocaleString()}t</div><p>Waste generated across Kenya, only a fraction captured through any traceable system today.</p></div>
              </div>
              <div className="tile half"><div className="num sm">~{recycled}%</div><p>Currently recycled nationwide</p></div>
              <div className="tile half"><div className="num sm">{biz}+</div><p>Circular businesses already active</p></div>
              <div className="tile full"><div className="num mint">${value}M+</div><p>In unlockable circular-economy value by 2030, the prize Matxchange is built to capture.</p></div>
            </div>
            <p className="mx-source">Source: Kenya Investment Authority, Waste Management &amp; Circular Economy Investment Prospectus, 2026</p>
            {live && (
              <p className="mx-live"><span className="dot" aria-hidden="true" />So far on MatXchange: <b>{Number(live.kg).toLocaleString("en-KE")} kg</b> recorded · <b>{Number(live.collectors).toLocaleString("en-KE")}</b> collectors paid · <b>KES {Number(live.kes_paid).toLocaleString("en-KE")}</b> paid to collectors · <b>{Number(live.co2e_avoided_kg).toLocaleString("en-KE")} kg</b> CO₂e avoided. <Link href="/impact">How we measure</Link></p>
            )}
          </div>
        </section>

        <section id="how" className="mx-how">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sol-recycler.webp" alt="" aria-hidden="true" className="bg" loading="lazy" decoding="async" />
          <div className="bgshade" />
          <div className="mx-wrap rel">
            <h2 className="mx-h2 light">How it <span className="mint">works</span></h2>
            <p className="mx-sub light">From waste to verified impact, one connected process.</p>
            <ol ref={howRef} className={`mx-steps reveal ${howOn ? "on" : ""}`}>
              {STEPS.map((s, i) => (
                <li key={s.n} className={`mx-step ${i === 3 ? "last" : ""}`} style={{ animationDelay: `${i * 0.7}s` }}>
                  <div className="top">
                    <span className={`ic ${s.tone}`}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{s.icon}</svg></span>
                    <span className="n">{s.n}</span>
                  </div>
                  <h3>{s.t}</h3>
                  <p>{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="about" className="mx-about">
          <div ref={aboutRef} className={`mx-wrap reveal ${aboutOn ? "on" : ""}`}>
            <div className="mx-about-head">
              <h2>Built for Kenya&apos;s circular economy</h2>
              <p>We&apos;re formalizing, digitizing, and verifying Kenya&apos;s waste sector, turning informal, invisible work into recognized, rewarded, and provable impact.</p>
              <a href="#contact" className="mx-textlink">Talk to our team <Arrow /></a>
            </div>
            <div className="mx-values">
              {ABOUT.map(([t, d, tone], i) => (
                <article key={t} className={`mx-value ${tone}`}>
                  <div className="mx-value-art">{ART[i]}</div>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </article>
              ))}
            </div>
            <div className="mx-founder">
              <div className="mx-founder-pic" aria-hidden="true">SO</div>
              <div>
                <h3>Founded by Samuel Ogera</h3>
                <p>Software engineer and climate entrepreneur in Nairobi. Tony Elumelu Foundation Entrepreneur (2025), student at African Leadership University, and former Stellar East Africa community manager. He built MatXchange to give informal collectors a record of every kilo they sell.</p>
                <p className="mx-recog">Backed by the Tony Elumelu Foundation and the Stellar Community Fund · <Link href="/impact">How we measure impact</Link> · <Link href="/open-source">Open source</Link></p>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="mx-faq" aria-labelledby="faq-h">
          <div className="mx-wrap">
            <h2 id="faq-h">Questions people ask</h2>
            <div className="mx-faq-list">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <Contact />
      </main>

      <footer className="mx-foot">
        <div className="mx-wrap">
          <div className="mx-foot-cta">
            <div>
              <h2>Every kilo, traced.</h2>
              <p>Join the collectors, yards, recyclers and producers building Kenya&apos;s circular economy on MatXchange.</p>
            </div>
            <div className="mx-foot-ctas">
              <Link href="/signup" className="mx-btn light">Get started free <Arrow /></Link>
              <a href="#contact" className="mx-foot-ghost">Talk to our team</a>
            </div>
          </div>
          <div className="mx-foot-grid">
            <div className="mx-foot-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/mx-logo.webp" alt="Matxchange" className="mx-foot-logo" width={46} height={28} />
              <p>The digital backbone for Kenya&apos;s circular economy.</p>
              <a href="mailto:hello@matxchange.co.ke" className="mx-mail">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8FC79A" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7.5l8 5.5 8-5.5" /></svg>
                hello@matxchange.co.ke
              </a>
              <p className="mx-foot-addr"><a href="tel:+254794984941">+254 794 984 941</a> · Nairobi, Kenya</p>
              <div className="mx-social">
                {SOCIAL.map((x) => (
                  <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer" aria-label={x.label} title={x.label}>{x.icon}</a>
                ))}
              </div>
            </div>
            <div className="mx-foot-cols">
              <div><h3>Platform</h3><Link href="/waste-management-platform-kenya">Platform overview</Link><Link href="/pricing">Pricing</Link><a href="#how">How It Works</a><a href="#solutions">Solutions</a><a href="#about">About</a><Link href="/login">Log In</Link></div>
              <div><h3>Solutions</h3><Link href="/collectors">Collectors</Link><Link href="/yards">Yards &amp; aggregators</Link><Link href="/recyclers">Recyclers</Link><Link href="/producers">Producers &amp; PROs</Link><Link href="/counties">Counties &amp; NEMA</Link></div>
              <div><h3>Get Started</h3><Link href="/signup">Sign Up</Link><a href="#contact">Contact Us</a><a href="mailto:hello@matxchange.co.ke">Email us</a></div>
              <div><h3>Legal</h3><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link><Link href="/refunds">Refund Policy</Link><Link href="/open-source">Open source and open data</Link><Link href="/impact">Impact</Link><Link href="/cookies">Cookie Policy</Link><a href="/status">System status</a><CookieSettingsLink className="mx-footbtn" /></div>
            </div>
          </div>
          <div className="mx-foot-bottom">
            <span>&copy; {new Date().getFullYear()} MATXCHANGE LTD · All rights reserved.</span>
            <span className="mx-foot-legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link><CookieSettingsLink className="mx-footbtn inline" /></span>
          </div>
        </div>
      </footer>

      <nav className="mx-bottomnav" aria-label="Quick">
        <a href="#top"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11.5L12 4l8 7.5" /><path d="M6 10v9h12v-9" /></svg><span>Home</span></a>
        <a href="#solutions"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.6" /><rect x="14" y="3" width="7" height="7" rx="1.6" /><rect x="3" y="14" width="7" height="7" rx="1.6" /><rect x="14" y="14" width="7" height="7" rx="1.6" /></svg><span>Solutions</span></a>
        <Link href="/signup" className="join"><span className="fab">&#8594;</span><span>Join</span></Link>
        <a href="#how"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M15 9l-2 5-5 2 2-5z" strokeLinejoin="round" /></svg><span>Process</span></a>
        <a href="#contact"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M4 7l8 6 8-6" /></svg><span>Contact</span></a>
      </nav>
    </div>
  );
}

const DIAL: [string, string, string][] = [
  ["+254", "Kenya", "🇰🇪"], ["+256", "Uganda", "🇺🇬"], ["+255", "Tanzania", "🇹🇿"], ["+250", "Rwanda", "🇷🇼"], ["+257", "Burundi", "🇧🇮"],
  ["+211", "South Sudan", "🇸🇸"], ["+251", "Ethiopia", "🇪🇹"], ["+252", "Somalia", "🇸🇴"], ["+243", "DR Congo", "🇨🇩"], ["+260", "Zambia", "🇿🇲"],
  ["+265", "Malawi", "🇲🇼"], ["+258", "Mozambique", "🇲🇿"], ["+263", "Zimbabwe", "🇿🇼"], ["+27", "South Africa", "🇿🇦"], ["+234", "Nigeria", "🇳🇬"],
  ["+233", "Ghana", "🇬🇭"], ["+20", "Egypt", "🇪🇬"], ["+212", "Morocco", "🇲🇦"], ["+971", "UAE", "🇦🇪"], ["+91", "India", "🇮🇳"], ["+86", "China", "🇨🇳"],
  ["+44", "United Kingdom", "🇬🇧"], ["+49", "Germany", "🇩🇪"], ["+33", "France", "🇫🇷"], ["+31", "Netherlands", "🇳🇱"], ["+46", "Sweden", "🇸🇪"],
  ["+1", "USA / Canada", "🇺🇸"],
];

const TOPICS: { k: string; t: string; d: string; role: string; hint: string }[] = [
  { k: "sell", t: "Sell my waste and get paid", d: "I collect recyclables", role: "Collector", hint: "Where do you collect, and what materials?" },
  { k: "yard", t: "Run my yard on MatXchange", d: "Weighing, payouts, stock", role: "Aggregator / yard", hint: "Tell us about your yard: location, tonnes a month, how you pay collectors today." },
  { k: "buy", t: "Buy verified recycled material", d: "PET, HDPE, paper, metals", role: "Recycler / buyer", hint: "Which materials, how much a month, and where should it be delivered?" },
  { k: "epr", t: "EPR compliance for my brand", d: "Credits and audit-ready data", role: "Producer / PRO", hint: "Which products and roughly how many tonnes do you place on the market?" },
  { k: "carbon", t: "Carbon credits and impact data", d: "Verified, registry-ready", role: "Organization", hint: "What impact data or credits are you looking for?" },
  { k: "partner", t: "Partner or invest", d: "Funders, NGOs, counties", role: "Partner / investor", hint: "Tell us about your organization and what you have in mind." },
  { k: "press", t: "Media or speaking", d: "Interviews, events", role: "Media", hint: "What's the story or event, and your deadline?" },
  { k: "other", t: "Something else", d: "Ask us anything", role: "Other", hint: "How can we help?" },
];

function Contact() {
  const [step, setStep] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [f, setF] = useState({ name: "", email: "", phone: "", company: "", message: "" });
  const [cc, setCc] = useState("+254");
  const [bad, setBad] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const chosen = TOPICS.filter((x) => picked.includes(x.k));
  const tp = chosen[0];
  const toggle = (k: string) => { setPicked((xs) => (xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k])); setErr(""); };
  const topicLabel = chosen.map((x) => (x.k === "other" ? `Other: ${other.trim()}` : x.t)).join("; ");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setF({ ...f, [k]: e.target.value }); setBad({ ...bad, [k]: false }); setErr("");
  };
  function next() {
    if (!chosen.length) { setErr("Choose at least one thing you'd like to talk about."); return; }
    if (picked.includes("other") && !other.trim()) { setErr("Tell us briefly what it's about."); return; }
    setErr(""); setStep(2);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !tp) return;
    const b: Record<string, boolean> = {};
    if (!f.name.trim()) b.name = true;
    const digits = f.phone.replace(/\D/g, "").replace(/^0+/, "");
    const hasEmail = !!f.email.trim(), hasPhone = digits.length > 0;
    if (!hasEmail && !hasPhone) { b.email = true; b.phone = true; }
    if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) b.email = true;
    if (hasPhone && (digits.length < 6 || digits.length > 13)) b.phone = true;
    if (Object.keys(b).length) { setBad(b); return; }
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("send_contact_message", {
      p_topic: topicLabel.slice(0, 80), p_role: [...new Set(chosen.map((x) => x.role))].join(", ").slice(0, 80),
      p_name: f.name, p_email: f.email.trim() || null, p_phone: f.phone.replace(/\D/g, "") ? cc + f.phone.replace(/\D/g, "").replace(/^0+/, "") : null, p_company: f.company || null, p_message: f.message.trim() || null,
    });
    setBusy(false);
    if (error) setErr(error.message.includes("several messages") ? error.message : "Couldn't send your message. Check your connection and try again.");
    else setSent(true);
  }

  return (
    <section id="contact" className="mx-contact">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="https://images.unsplash.com/photo-1523712999610-f77fbcfc3843?auto=format&fit=crop&w=1280&q=60" alt="Forest canopy" className="bg" loading="lazy" />
      <div className="bgshade" />
      <div className="mx-contact-inner">
        <h2 className="mx-h2 light">How can we <span className="mint">help you</span> make impact?</h2>
        <div className="mx-form-card">
          {sent ? (
            <div className="mx-sent" role="status">
              <span className="tick"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FBF9F5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg></span>
              <h3>Message sent</h3>
              <p>Thanks for reaching out, the Matxchange team will be in touch shortly. We&apos;ve emailed you a copy.</p>
            </div>
          ) : (
            <>
              <div className="mx-steps-head">
                <span className="mx-stepnum">STEP {step} OF 2</span>
                <span className="mx-steptitle">{step === 1 ? "What would you like to talk about?" : "Your contact details"}</span>
                {step === 1 && <span className="mx-stephint">Choose all that apply.</span>}
                {step === 2 && <span className="mx-chosen">{chosen.map((x) => <span key={x.k}>{x.k === "other" ? other || "Something else" : x.t}</span>)}</span>}
                <div className="mx-stepbar" aria-hidden="true"><span style={{ width: step === 1 ? "50%" : "100%" }} /></div>
              </div>
              {step === 1 ? (
                <div className="mx-step-pane" key="s1">
                  <div className="mx-topics" role="group" aria-label="Topics, choose all that apply">
                    {TOPICS.map((x) => (
                      <button key={x.k} type="button" role="checkbox" aria-checked={picked.includes(x.k)} className="mx-topic" onClick={() => toggle(x.k)}>
                        <span className="tx"><b>{x.t}</b><small>{x.d}</small></span>
                        <span className="ck" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  {picked.includes("other") && (
                    <div className="mx-fields one"><label><span>WHAT&apos;S IT ABOUT? <i>*</i></span><input value={other} onChange={(e) => { setOther(e.target.value); setErr(""); }} placeholder="A few words" maxLength={60} autoFocus /></label></div>
                  )}
                  {err && <p className="mx-formerr" role="alert">{err}</p>}
                  <div className="mx-sendrow">
                    <p className="mx-formnote">We reply within one working day.</p>
                    <button type="button" className="mx-next" onClick={next}>Continue{picked.length > 1 ? ` with ${picked.length}` : ""} <Arrow /></button>
                  </div>
                </div>
              ) : (
                <form className="mx-step-pane" key="s2" onSubmit={send} noValidate>
                  <div className="mx-fields">
                    <label className={bad.name ? "bad" : ""}><span>NAME <i>*</i></span><input value={f.name} onChange={set("name")} placeholder="Your name" autoComplete="name" autoFocus /></label>
                    <label className={bad.email ? "bad" : ""}><span>EMAIL</span><input type="email" value={f.email} onChange={set("email")} placeholder="you@company.com" autoComplete="email" /></label>
                    <label className={bad.phone ? "bad" : ""}><span>PHONE</span>
                      <span className="mx-phone">
                        <select value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country code">
                          {DIAL.map(([c, n, flag]) => <option key={c + n} value={c} title={n}>{flag} {c}</option>)}
                        </select>
                        <input type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder={cc === "+254" ? "712 345 678" : "Phone number"} autoComplete="tel-national" />
                      </span>
                    </label>
                    <p className="mx-fieldhint">Leave an email, a phone number or both, whichever you prefer.</p>
                    <label><span>COMPANY</span><input value={f.company} onChange={set("company")} placeholder="Organization" autoComplete="organization" /></label>
                    <label className="wide"><span>ANYTHING ELSE WE SHOULD KNOW? <em>OPTIONAL</em></span><textarea rows={2} value={f.message} onChange={set("message")} placeholder={tp?.hint ?? "Anything that helps us prepare"} /></label>
                  </div>
                  {Object.values(bad).some(Boolean) && <p className="mx-formerr" role="alert">Add your name and an email or phone number we can reach you on.</p>}
                  {err && <p className="mx-formerr" role="alert">{err}</p>}
                  <div className="mx-sendrow">
                    <button type="button" className="mx-back" onClick={() => setStep(1)}><span aria-hidden="true">&#8592;</span> Back</button>
                    <p className="mx-formnote">By sending, you agree to our <Link href="/privacy">Privacy Policy</Link>.</p>
                    <button className="mx-send" aria-label="Send message" disabled={busy}>
                      <svg viewBox="0 0 120 120" className={busy ? "spin fast" : "spin"} aria-hidden="true">
                        <defs><path id="mxring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs>
                        <text fill="rgba(255,255,255,.85)" fontSize="10.5" fontWeight="700" letterSpacing="3.5"><textPath href="#mxring">{busy ? "SENDING… · SENDING… · SENDING… · " : "SEND YOUR MESSAGE · SEND YOUR MESSAGE · "}</textPath></text>
                      </svg>
                      <span className="core">&#8599;</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
