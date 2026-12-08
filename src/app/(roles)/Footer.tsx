import Link from "next/link";

export default function RoleFooter({ line, cta, href, sub = "Join the collectors, yards, recyclers and producers building Kenya's circular economy on MatXchange." }: { line: string; cta: string; href: string; sub?: string }) {
  return (
    <footer className="rp-foot">
      <div className="rp-wrap">
        <div className="rp-foot-cta">
          <div><h2>{line}</h2><p>{sub}</p></div>
          <div className="rp-foot-ctas"><Link className="rp-bt lt" href={href}>{cta} <span aria-hidden="true">→</span></Link><Link className="rp-ghost" href="/#contact">Talk to our team</Link></div>
        </div>
        <div className="rp-foot-cols">
          <div><b>Solutions</b><Link href="/collectors">Collectors</Link><Link href="/yards">Yards &amp; aggregators</Link><Link href="/recyclers">Recyclers</Link><Link href="/producers">Producers &amp; PROs</Link><Link href="/counties">Counties &amp; NEMA</Link></div>
          <div><b>Platform</b><Link href="/waste-management-platform-kenya">Platform overview</Link><Link href="/pricing">Pricing</Link><a href="/status">System status</a><Link href="/login">Log in</Link></div>
          <div><b>Company</b><Link href="/#about">About</Link><Link href="/#contact">Contact</Link><a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a><a href="tel:+254794984941">+254 794 984 941</a></div>
          <div><b>Legal</b><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/refunds">Refunds</Link><Link href="/cookies">Cookies</Link><Link href="/open-source">Open source</Link><Link href="/impact">Impact</Link><Link href="/report-partners">Receive waste reports</Link></div>
        </div>
        <small>© {new Date().getFullYear()} MATXCHANGE LTD · Nairobi, Kenya</small>
      </div>
    </footer>
  );
}
