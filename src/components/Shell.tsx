import Link from "next/link";
import type { Me } from "@/lib/session";
import { signOut } from "@/lib/actions";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";
import SideNav, { type NavItem } from "./SideNav";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Platform admin", org_admin: "Admin", yard_operator: "Yard operator", finance: "Finance",
  collector: "Collector", buyer: "Buyer", producer: "Producer", auditor: "Auditor", driver: "Driver",
};

const initials = (name: string | null) =>
  (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

export default function Shell({ me, links, children }: { me: Me; links: NavItem[]; children: React.ReactNode }) {
  return (
    <div className="app">
      <aside className="side">
        <Link href="/" className="brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={55} height={30} />
          <span className="brand-name">Mat<span>X</span>change</span>
        </Link>
        <SideNav links={links} />
        <div className="side-foot">
          <div className="who">
            <div className="avatar" aria-hidden="true">{initials(me.full_name)}</div>
            <div className="who-text">
              <div className="who-name">{me.full_name ?? "Signed in"}</div>
              <div className="who-org">{ROLE_LABEL[me.role]}{me.org_name ? `, ${me.org_name}` : ""}</div>
            </div>
            <form action={signOut}>
              <button type="submit" className="secondary">Sign out</button>
            </form>
          </div>
          <nav className="side-legal" aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><CookieSettingsLink /></nav>
        </div>
      </aside>
      <div className="content">
        <main>{children}</main>
      </div>
    </div>
  );
}
