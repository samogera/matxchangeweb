import Link from "next/link";
import HelpFab from "./HelpFab";

/** Clean, centred auth layout: the MX mark top-left, one card, quiet footer, and role help bottom-right. */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <div className="authx">
      <header className="authx-top">
        <Link href="/" className="authx-brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-sm.png" alt="MatXchange" width={55} height={30} />
        </Link>
        <Link href="/" className="authx-back"><span aria-hidden="true">←</span> Back to home</Link>
      </header>
      <main className="authx-main">
        <h1>{title}</h1>
        {subtitle && <p className="authx-sub">{subtitle}</p>}
        <div className="authx-card">{children}</div>
        {footer && <div className="authx-foot">{footer}</div>}
      </main>
      <footer className="authx-legal">© {new Date().getFullYear()} Matxchange Ltd · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/refunds">Refunds</Link> · <Link href="/cookies">Cookies</Link> · <Link href="/help/roles">Help</Link> · <a href="/status">Status</a></footer>
      <HelpFab />
    </div>
  );
}
