import { logoUrl } from "@/lib/logo";
import Link from "next/link";
import type { Me } from "@/lib/session";
import { signOut } from "@/lib/actions";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";
import SideNav, { type NavItem } from "./SideNav";
import NotificationBell from "./NotificationBell";
import NavToggle from "./NavToggle";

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
      <aside className="side" id="side">
        <Link href="/" className="brand" aria-label="MatXchange home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-sm.png" alt="" width={55} height={30} />
          <span className="brand-name">Mat<span>X</span>change</span>
        </Link>
        <div className="side-org" title={me.org_name ?? "MatXchange"}>
          {me.org_logo
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img className="side-org-logo" src={logoUrl(me.org_logo)} alt="" />
            : <span className="side-org-mark" aria-hidden="true">{initials(me.org_name ?? "MatXchange")}</span>}
          <span className="side-org-text"><b>{me.org_name ?? (me.role === "super_admin" ? "MatXchange HQ" : "Personal account")}</b><em>{ROLE_LABEL[me.role]}</em></span>
        </div>
        <SideNav links={me.has_fleet || me.role === "super_admin" ? links : withoutFleet(links)} />
        <div className="side-foot">
          <div className="who">
            <Link href="/profile" className="who-link" aria-label="My profile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <div className="avatar" aria-hidden="true">{me.avatar_url ? <img src={me.avatar_url} alt="" /> : initials(me.full_name)}</div>
              <div className="who-text">
                <div className="who-name">{me.full_name ?? "Signed in"}</div>
                <div className="who-org">{me.email ?? ROLE_LABEL[me.role]}</div>
              </div>
            </Link>
            <form action={signOut}>
              <button type="submit" className="side-out" aria-label="Sign out" title="Sign out">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" /></svg>
              </button>
            </form>
          </div>
          <nav className="side-legal" aria-label="Legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/refunds">Refunds</Link><CookieSettingsLink /></nav>
        </div>
      </aside>
      <div className="content">
        <div className="topbar">
          <NavToggle />
          <Link href="/" className="topbar-brand" aria-label="MatXchange home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-sm.png" alt="" width={44} height={24} />
          </Link>
          <span className="topbar-gap" />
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
