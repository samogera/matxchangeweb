import Link from "next/link";

export default function RoleFooter({ line, cta, href }: { line: string; cta: string; href: string }) {
  return (
    <footer className="rp-foot">
      <div className="rp-wrap">
        <div className="rp-foot-cta"><h2>{line}</h2><Link className="rp-bt lt" href={href}>{cta}</Link></div>
        <div className="rp-foot-cols">
          <div><b>Solutions</b><Link href="/collectors">Collectors</Link><Link href="/yards">Yards &amp; aggregators</Link><Link href="/recyclers">Recyclers</Link><Link href="/producers">Producers &amp; PROs</Link><Link href="/counties">Counties &amp; NEMA</Link></div>
          <div><b>Platform</b><Link href="/waste-management-platform-kenya">Platform overview</Link><Link href="/pricing">Pricing</Link><a href="/status">System status</a><Link href="/login">Log in</Link></div>
          <div><b>Company</b><Link href="/#about">About</Link><Link href="/#contact">Contact</Link><a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a><a href="tel:+254794984941">+254 794 984 941</a></div>
          <div><b>Legal</b><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/refunds">Refunds</Link><Link href="/cookies">Cookies</Link></div>
        </div>
        <small>© {new Date().getFullYear()} MATXCHANGE LTD · Nairobi, Kenya</small>
      </div>
    </footer>
  );
}
