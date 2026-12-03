import Link from "next/link";
import { Cabin_Sketch } from "next/font/google";
import "./roles.css";

const chalk = Cabin_Sketch({ subsets: ["latin"], weight: ["700"], variable: "--font-chalk", display: "swap" });

export default function RolesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`rp ${chalk.variable}`}>
      <header className="rp-head">
        <nav className="rp-nav" aria-label="Main">
          <Link href="/" aria-label="MatXchange home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mx-logo.webp" alt="MatXchange" width={42} height={25} />
          </Link>
          <div className="rp-links">
            <Link href="/#solutions" className="hide-sm">Solutions</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Log in</Link>
          </div>
          <Link className="rp-bt sm" href="/signup">Join free</Link>
        </nav>
      </header>
      <main id="main">{children}</main>
    </div>
  );
}
