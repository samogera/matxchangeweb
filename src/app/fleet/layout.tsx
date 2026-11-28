import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { navFor } from "@/lib/nav";

export default async function FleetLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/fleet");
  return <Shell me={me} links={navFor(me.role)}>{children}</Shell>;
}
