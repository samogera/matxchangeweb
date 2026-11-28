import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/finance");
  const links: [string, string][] = me.role === "org_admin"
    ? [["/org", "Dashboard"], ["/finance", "Payouts"], ["/finance/invoices", "Invoices"]]
    : [["/finance", "Payouts"], ["/finance/invoices", "Invoices"], ["/audit", "Audit"]];
  return <Shell me={me} links={links}>{children}</Shell>;
}
