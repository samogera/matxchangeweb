import Link from "next/link";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="legal">
      <header className="legal-top">
        <Link href="/" className="authx-brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-sm.png" alt="" width={44} height={24} />
                  </Link>
        <nav aria-label="Site">
          <Link href="/waste-management-platform-kenya">Platform</Link><Link href="/impact">Impact</Link><Link href="/help/roles">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link><Link href="/open-source">Open source</Link>
        </nav>
      </header>
      <main className="legal-main">{children}</main>
      <footer className="legal-foot">
        <span>© {new Date().getFullYear()} MATXCHANGE LTD · Kenya</span>
        <span><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/refunds">Refunds</Link> · <Link href="/open-source">Open source (AGPL)</Link> · <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a> · <CookieSettingsLink /></span>
      </footer>
    </div>
  );
}
