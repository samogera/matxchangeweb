import Shell from "@/components/Shell";
import { requirePortal, HOME } from "@/lib/session";

export default async function AuditLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/audit");
  const home = HOME[me.role];
  return <Shell me={me} links={[["/audit", "Audit log", "audit"], ...(home !== "/audit" ? [["#", "Back"], [home, "Home", "home"]] as [string, string, string?][] : [])]}>{children}</Shell>;
}
