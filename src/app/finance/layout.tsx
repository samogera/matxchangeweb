import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { ORG_NAV } from "@/lib/nav";
import type { NavItem } from "@/components/SideNav";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/finance");
  const links: NavItem[] = me.role === "org_admin" ? ORG_NAV : [
    ["/finance", "Overview", "overview"], ["#", "Money"], ["/finance/payouts", "Payouts", "payouts"],
    ["/finance/invoices", "Invoices", "invoices"], ["#", "Records"], ["/audit", "Audit log", "audit"],
  ];
  return <Shell me={me} links={links}>{children}</Shell>;
}
