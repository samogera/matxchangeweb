import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { ORG_NAV, fullNav } from "@/lib/nav";
import type { NavItem } from "@/components/SideNav";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/finance");
  const links: NavItem[] = me.role === "org_admin" ? ORG_NAV : fullNav("finance");
  return <Shell me={me} links={links}>{children}</Shell>;
}
