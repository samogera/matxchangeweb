import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function OrgLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/org");
  return (
    <Shell
      me={me}
      links={[
        ["/org", "Dashboard"], ["/yard", "Weigh-in"], ["/org/prices", "Prices"], ["/org/sales", "Sales"],
        ["/org/epr", "EPR credits"], ["/finance", "Finance"], ["/org/settings", "Team & sites"], ["/audit", "Audit"],
      ]}
    >
      {children}
    </Shell>
  );
}
