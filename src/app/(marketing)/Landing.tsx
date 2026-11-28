"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { readConsent } from "@/components/legal/CookieConsent";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";
import "./landing.css";
import { FAQ } from "./faq";

const SITE = "https://matxchangeweb.vercel.app";

const SOLUTIONS = [
  { title: "Collectors", img: "/brand/sol-collector.webp", alt: "Waste collector carrying bags of sorted recyclables through a city street",
    text: "Log every kilogram you collect, build a verified track record, and get paid instantly over M-Pesa, no middlemen, no waiting." },
  { title: "Aggregators", img: "/brand/sol-aggregator.webp", alt: "Aggregator moving a bulk bag of recyclables at night",
    text: "Coordinate collection routes, consolidate volumes, and hand recyclers fully transparent, auditable records, every batch traceable to its source, anchored on-chain as a RECO token." },
  { title: "Recyclers", img: "/brand/sol-recycler.webp", alt: "Sorted cardboard at a recycling-only collection point",
    text: "Secure a steady, verified supply of sorted material and follow every truck from the yard to your gate." },
  { title: "Organizations", img: "https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=1100&q=70", alt: "Team reviewing sustainability data together in a bright office",
    text: "Make data-driven ESG decisions, meet EPR obligations, and demonstrate verified impact with audit-ready circular-economy data." },
];

const STEPS = [
  { n: "01", t: "Trace", d: "Every kilogram is logged at the point of collection, weighed, photographed, and recorded.", tone: "amber",
    icon: <><path d="M12 3l7 4v6c0 4-3 6.5-7 8-4-1.5-7-4-7-8V7z" /><path d="M9.5 12l1.8 1.8L15 10" /></> },
  { n: "02", t: "Connect", d: "Collectors, aggregators, recyclers and producers link up, M-Pesa pays out the moment a transaction confirms.", tone: "green",
    icon: <><circle cx="6" cy="7" r="2.4" /><circle cx="18" cy="7" r="2.4" /><circle cx="12" cy="18" r="2.4" /><path d="M8 8.2l3 8M16 8.2l-3 8M8.4 7h7.2" /></> },
  { n: "03", t: "Verify", d: "Each transaction is anchored to the Stellar blockchain as a RECO token, tamper-proof and auditable.", tone: "amber",
    icon: <><path d="M12 3l6 2.5v5c0 3.5-2.5 5.8-6 7-3.5-1.2-6-3.5-6-7v-5z" /><path d="M12 8v4l2.5 1.5" /></> },
  { n: "04", t: "Measure", d: "Real-time dashboards show kilograms collected, payouts made, and tokens minted, live impact data.", tone: "mint",
    icon: <path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7" /> },
];

const ABOUT = [
  ["Our Mission", "A transparent, inclusive system where every collector is recognized, every kilogram counted, every payment instant, and every impact verified.", "green"],
  ["The Problem", "Millions of informal waste pickers work with no formal records, no reliable payment, and no proof of impact, while recyclers lack supply-chain visibility.", "amber"],
  ["Our Vision", "A Kenya where every recycled product carries a verified story, and circular-economy data drives real investment and policy.", "green"],
];



const PARTNERS = [
  { k: "gallant" },
  { k: "tef", src: "/brand/partner-tef.webp", alt: "The Tony Elumelu Foundation", h: 44 },
  { k: "kawr", src: "/brand/partner-kawr.webp", alt: "KAWR", h: 50 },
  { k: "frappe", src: "/brand/partner-frappe.webp", alt: "Frappe", h: 28 },
  { k: "stellar", src: "/brand/partner-stellar.webp", alt: "Stellar Development Foundation", h: 26 },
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

function useCount(target: number, run: boolean) {
  const [v, setV] = useState(0);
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
  const [dark, setDark] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(1);
  const [heroRef, heroOn] = useReveal<HTMLDivElement>();
  const [solRef, solOn] = useReveal<HTMLDivElement>();
  const [oppRef, oppOn] = useReveal<HTMLDivElement>();
  const [howRef, howOn] = useReveal<HTMLOListElement>();
  const [aboutRef, aboutOn] = useReveal<HTMLDivElement>();
  const waste = useCount(22000, oppOn), recycled = useCount(4, oppOn), biz = useCount(120, oppOn), value = useCount(700, oppOn);

  useEffect(() => {
    try { setDark(localStorage.getItem("mx_theme") === "dark"); } catch {}
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const toggle = () => setDark((d) => { try { if (readConsent()?.preferences) localStorage.setItem("mx_theme", d ? "light" : "dark"); } catch {} return !d; });

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${SITE}/#org`, name: "Matxchange Ltd", alternateName: "MatXchange", url: SITE, logo: `${SITE}/brand/mx-logo.webp`,
        email: "samuel@matxchange.co.ke", areaServed: "KE", address: { "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" },
        sameAs: ["https://www.linkedin.com/company/matxchangeltd", "https://x.com/matxchange", "https://www.instagram.com/matxchange/"] },
      { "@type": "WebSite", "@id": `${SITE}/#site`, url: SITE, name: "MatXchange", publisher: { "@id": `${SITE}/#org` }, inLanguage: "en-KE" },
      { "@type": "SoftwareApplication", name: "MatXchange", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS",
        description: "Waste traceability, M-Pesa payouts, fleet tracking and EPR credits for Kenya's circular economy.",
        offers: { "@type": "Offer", price: "0", priceCurrency: "KES" }, publisher: { "@id": `${SITE}/#org` } },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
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
            <img src="/brand/mx-logo.webp" alt="Matxchange" width={46} height={28} />
          </Link>
          <div className="mx-links">
            <a href="#top" className="active"><span className="dot" />Home</a>
            <a href="#how">How It Works</a>
            <a href="#solutions">Solutions</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </div>
          <div className="mx-actions">
            <button type="button" className="mx-theme" onClick={toggle} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
              {dark
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F0A940" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2.5M12 19v2.5M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2.5 12H5M19 12h2.5M4.2 19.8L6 18M18 6l1.8-1.8" /></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8A5A2E" strokeWidth="1.8" strokeLinejoin="round"><path d="M20 13.5A8 8 0 1 1 10.5 4a6.3 6.3 0 0 0 9.5 9.5z" /></svg>}
            </button>
            <Link href="/login" className="mx-login">Log In</Link>
            <Link href="/signup" className="mx-btn sm">Get Started <Arrow up /></Link>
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
            <img src="/brand/hero-planetb.webp" alt="Protester holding a hand-painted sign reading There is No Planet B" fetchPriority="high" width={1125} height={750} />
            <div className="mx-banner-shade" />
            <ul className="mx-banner-tags">
              <li><span style={{ background: "#5FBF7A" }} />Verified on-chain</li>
              <li><span style={{ background: "#F0A940" }} />Instant M-Pesa payouts</li>
              <li><span style={{ background: "#7FB0E8" }} />Full material traceability</li>
            </ul>
          </div>
        </section>

        <section className="mx-partners" aria-label="Partners">
          <p className="mx-partners-label">Part of Kenya&apos;s circular-economy ecosystem</p>
          <div className="mx-marquee">
            <div className="mx-track">
              {[0, 1].map((r) => PARTNERS.map((p) => (
                <div key={`${r}-${p.k}`} className="mx-partner" aria-hidden={r === 1}>
                  {p.k === "gallant" ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/brand/gallant-lion.webp" alt={r ? "" : "Gallant"} style={{ height: 38 }} />
                      <span className="mx-gallant"><b>Gallant</b><small>Corporate services</small></span>
                    </>
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={p.src} alt={r ? "" : p.alt} style={{ height: p.h }} loading="lazy" />
                  )}
                </div>
              )))}
            </div>
          </div>
        </section>

        <section id="solutions" className="mx-section">
          <h2 className="mx-h2">Built for <span className="green">every stakeholder</span></h2>
          <p className="mx-sub">Matxchange gives every player in Kenya&apos;s waste economy the tools to log, verify, and get paid. Tap a card to explore.</p>
          <div ref={solRef} className={`mx-sol reveal ${solOn ? "on" : ""}`}>
            {SOLUTIONS.map((s, i) => (
              <button type="button" key={s.title} className={`mx-solcard ${open === i ? "open" : ""}`} onClick={() => setOpen(i)} onMouseEnter={() => setOpen(i)} aria-expanded={open === i}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.img} alt={s.alt} loading="lazy" />
                <span className="shade" />
                <span className="body">
                  <span className="head"><span className="t">{s.title}</span><span className="go" aria-hidden="true">&#8599;</span></span>
                  <span className="desc">{s.text}</span>
                </span>
              </button>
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
          </div>
        </section>

        <section id="how" className="mx-how">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/sol-recycler.webp" alt="" aria-hidden="true" className="bg" loading="lazy" />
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
          <div ref={aboutRef} className={`mx-wrap mx-about-grid reveal ${aboutOn ? "on" : ""}`}>
            <div className="lead">
              <h2>Built for Kenya&apos;s circular economy</h2>
              <p>We&apos;re formalizing, digitizing, and verifying Kenya&apos;s waste sector, turning informal, invisible work into recognized, rewarded, and provable impact.</p>
              <a href="#contact" className="mx-textlink">Talk to our team <Arrow /></a>
            </div>
            <div className="cards">
              {ABOUT.map(([t, d, tone], i) => (
                <div key={t} className={`mx-aboutcard ${tone}`}>
                  <span className="n">0{i + 1}</span>
                  <div><h3><span className="dot" />{t}</h3><p>{d}</p></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-faq mx-wrap" aria-labelledby="faq-h">
          <h2 id="faq-h" className="mx-h2">Questions, answered</h2>
          <div className="mx-faq-list">
            {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>

        <Contact />
      </main>

      <footer className="mx-foot">
        <div className="mx-wrap mx-foot-grid">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mx-logo.webp" alt="Matxchange" className="mx-foot-logo" width={46} height={28} />
            <p>The digital backbone for Kenya&apos;s circular economy.</p>
            <a href="mailto:samuel@matxchange.co.ke" className="mx-mail">samuel@matxchange.co.ke</a>
            <div className="mx-social">
              <a href="https://www.instagram.com/matxchange/" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.7" /><circle cx="17.2" cy="6.8" r=".6" fill="currentColor" /></svg></a>
              <a href="https://www.linkedin.com/company/matxchangeltd" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6.94 8.6H4.4V19.5h2.54V8.6zM5.67 4.4a1.47 1.47 0 1 0 0 2.94 1.47 1.47 0 0 0 0-2.94zM19.6 19.5h-2.53v-5.3c0-1.35-.49-2.27-1.7-2.27-.93 0-1.48.62-1.72 1.22-.09.22-.11.52-.11.82v5.53H11V8.6h2.44v1.5c.35-.55 1.2-1.75 3.03-1.75 2.2 0 3.13 1.44 3.13 3.96v7.19z" /></svg></a>
              <a href="https://x.com/matxchange" target="_blank" rel="noopener noreferrer" aria-label="X"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M17.53 3h2.97l-6.48 7.4L21.75 21h-6l-4.7-6.13L5.68 21H2.7l6.94-7.93L2.25 3h6.15l4.25 5.6L17.53 3zm-1.05 16.2h1.65L7.6 4.72H5.83L16.48 19.2z" /></svg></a>
            </div>
          </div>
          <div className="mx-foot-cols">
            <div><h3>Platform</h3><a href="#how">How It Works</a><a href="#solutions">Solutions</a><a href="#about">About</a><Link href="/map">Network map</Link></div>
            <div><h3>Get Started</h3><Link href="/login">Log In</Link><Link href="/signup">Sign Up</Link><a href="#contact">Contact Us</a></div>
            <div><h3>Legal</h3><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link><CookieSettingsLink className="mx-footbtn" /></div>
          </div>
        </div>
        <div className="mx-wrap mx-foot-bottom"><span>&copy; {new Date().getFullYear()} Matxchange Ltd. All rights reserved.</span><span>Nairobi, Kenya</span></div>
      </footer>

      <nav className="mx-bottomnav" aria-label="Quick">
        <a href="#top"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M4 11.5L12 4l8 7.5" /><path d="M6 10v9h12v-9" /></svg><span>Home</span></a>
        <a href="#solutions"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.6" /><rect x="14" y="3" width="7" height="7" rx="1.6" /><rect x="3" y="14" width="7" height="7" rx="1.6" /><rect x="14" y="14" width="7" height="7" rx="1.6" /></svg><span>Solutions</span></a>
        <Link href="/signup" className="join"><span className="fab">&#8594;</span><span>Join</span></Link>
        <Link href="/login"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg><span>Log In</span></Link>
        <a href="#contact"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M4 7l8 6 8-6" /></svg><span>Contact</span></a>
      </nav>
    </div>
  );
}

function Contact() {
  const [f, setF] = useState({ name: "", email: "", company: "", role: "", message: "" });
  const [bad, setBad] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setF({ ...f, [k]: e.target.value }); setBad({ ...bad, [k]: false }); setErr("");
  };
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const b: Record<string, boolean> = {};
    if (!f.name.trim()) b.name = true;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) b.email = true;
    if (!f.role.trim()) b.role = true;
    if (!f.message.trim()) b.message = true;
    if (Object.keys(b).length) { setBad(b); return; }
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("submit_contact", { p_name: f.name, p_email: f.email, p_company: f.company, p_role: f.role, p_message: f.message });
    setBusy(false);
    if (error) setErr(error.message.includes("several messages") ? error.message : "Couldn't send your message. Check your connection and try again.");
    else setSent(true);
  }
  return (
    <section id="contact" className="mx-contact">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="https://images.unsplash.com/photo-1523712999610-f77fbcfc3843?auto=format&fit=crop&w=1600&q=70" alt="" aria-hidden="true" className="bg" loading="lazy" />
      <div className="bgshade" />
      <div className="mx-wrap rel">
        <h2 className="mx-h2 light">How can we <span className="mint">help you</span> make impact?</h2>
        <div className="mx-form-card">
          {sent ? (
            <div className="mx-sent" role="status">
              <span className="tick"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FBF9F5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg></span>
              <h3>Message sent</h3>
              <p>Thanks for reaching out, the Matxchange team will be in touch shortly.</p>
            </div>
          ) : (
            <form onSubmit={send} noValidate>
              <div className="mx-fields">
                <label className={bad.name ? "bad" : ""}><span>Name <i>*</i></span><input value={f.name} onChange={set("name")} placeholder="Your name" autoComplete="name" /></label>
                <label className={bad.email ? "bad" : ""}><span>Email <i>*</i></span><input type="email" value={f.email} onChange={set("email")} placeholder="you@company.com" autoComplete="email" /></label>
                <label><span>Company</span><input value={f.company} onChange={set("company")} placeholder="Organization" autoComplete="organization" /></label>
                <label className={bad.role ? "bad" : ""}><span>Role <i>*</i></span>
                  <select value={f.role} onChange={set("role")}>
                    <option value="">Choose one</option>
                    {["Collector", "Aggregator or yard", "Recycler", "Buyer", "Producer or PRO", "County or regulator", "Investor or partner", "Other"].map((r) => <option key={r}>{r}</option>)}
                  </select>
                </label>
                <label className={`wide ${bad.message ? "bad" : ""}`}><span>Message <i>*</i></span><textarea rows={2} value={f.message} onChange={set("message")} placeholder="Tell us how you'd like to get involved" /></label>
              </div>
              {Object.values(bad).some(Boolean) && <p className="mx-formerr" role="alert">Please fill in the required fields with a valid email before sending.</p>}
              {err && <p className="mx-formerr" role="alert">{err}</p>}
              <div className="mx-sendrow">
                <p className="mx-formnote">We reply within one working day. See our <Link href="/privacy">Privacy Policy</Link>.</p>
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
        </div>
      </div>
    </section>
  );
}
