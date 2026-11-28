import Link from "next/link";

/** Clean, centred auth layout: small logo top-left, one card, quiet footer. */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <div className="authx">
      <header className="authx-top">
        <Link href="/" className="authx-brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={44} height={24} />
          <span>Mat<b>X</b>change</span>
        </Link>
        <Link href="/" className="authx-back">← Back to home</Link>
      </header>
      <main className="authx-main">
        <h1>{title}</h1>
        {subtitle && <p className="authx-sub">{subtitle}</p>}
        <div className="authx-card">{children}</div>
        {footer && <div className="authx-foot">{footer}</div>}
      </main>
      <footer className="authx-legal">© {new Date().getFullYear()} Matxchange Ltd · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/cookies">Cookies</Link></footer>
    </div>
  );
}
