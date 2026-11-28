import Link from "next/link";
import type { Me } from "@/lib/session";
import { signOut } from "@/lib/actions";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";
import SideNav, { type NavItem } from "./SideNav";
import NotificationBell from "./NotificationBell";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Platform admin", org_admin: "Admin", yard_operator: "Yard operator", finance: "Finance",
  collector: "Collector", buyer: "Recycler", producer: "Producer", auditor: "Auditor", driver: "Driver", regulator: "Regulator", fleet_manager: "Fleet manager",
};

const initials = (name: string | null) =>
  (name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** Drop the fleet pages, and any section heading left with nothing under it. */
function withoutFleet(links: NavItem[]): NavItem[] {
  const kept = links.filter(([href]) => !href.startsWith("/fleet"));
  return kept.filter(([href], i) => href !== "#" || (kept[i + 1] && kept[i + 1][0] !== "#"));
}

export default function Shell({ me, links, children }: { me: Me; links: NavItem[]; children: React.ReactNode }) {
  return (
    <div className="app">
      <aside className="side">
        <Link href="/" className="brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={55} height={30} />
          <span className="brand-name">Mat<span>X</span>change</span>
        </Link>
        <SideNav links={me.has_fleet || me.role === "super_admin" ? links : withoutFleet(links)} />
        <div className="side-foot">
          <div className="who">
            <Link href="/profile" className="who-link" aria-label="My profile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className="avatar" aria-hidden="true">{me.avatar_url ? <img src={me.avatar_url} alt="" /> : initials(me.full_name)}</div>
              <div className="who-text">
                <div className="who-name">{me.full_name ?? "Signed in"}</div>
                <div className="who-org">{ROLE_LABEL[me.role]}{me.org_name ? `, ${me.org_name}` : ""}</div>
              </div>
            </Link>
            <form action={signOut}>
              <button type="submit" className="secondary">Sign out</button>
            </form>
          </div>
          <nav className="side-legal" aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><CookieSettingsLink /></nav>
        </div>
      </aside>
      <div className="content">
        <div className="topbar">
          <NotificationBell userId={me.id} />
          <Link href="/profile" className="topbar-me" aria-label="My profile">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="avatar sm">{me.avatar_url ? <img src={me.avatar_url} alt="" /> : initials(me.full_name)}</span>
            <span className="topbar-name">{me.full_name?.split(" ")[0] ?? "Me"}</span>
          </Link>
        </div>
        <main>{children}</main>
      </div>
    </div>
  );
}
