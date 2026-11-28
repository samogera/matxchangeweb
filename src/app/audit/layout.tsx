import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function AuditLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/audit");
  return <Shell me={me} links={[["/", "Home"], ["/audit", "Audit log"]]}>{children}</Shell>;
}
