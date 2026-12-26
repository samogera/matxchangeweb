import Link from "next/link";
import { Cabin_Sketch } from "next/font/google";
import "./roles.css";
import ScrollUnlock from "@/components/ScrollUnlock";

const chalk = Cabin_Sketch({ subsets: ["latin"], weight: ["700"], variable: "--font-chalk", display: "swap" });

export default function RolesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`rolepg ${chalk.variable}`}>
      <header className="rp-head">
        <nav className="rp-nav" aria-label="Main">
          <Link href="/" className="logo" aria-label="MatXchange home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mx-logo.webp" alt="MatXchange" width={42} height={25} />
          </Link>
          <div className="rp-links">
            <Link href="/#how">How It Works</Link>
            <Link href="/#solutions">Solutions</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/#about">About</Link>
            <Link href="/#contact">Contact</Link>
          </div>
          <div className="rp-acts">
            <Link href="/login" className="rp-login">Log In</Link>
            <Link className="rp-bt sm" href="/signup">Join the pilot <span aria-hidden="true">↗</span></Link>
          </div>
        </nav>
      </header>
      <main id="main" className="rolepg-main">{children}</main>
    </div>
  );
}
