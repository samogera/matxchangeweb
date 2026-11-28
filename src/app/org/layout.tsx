import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { ORG_NAV } from "@/lib/nav";

export default async function OrgLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/org");
  return <Shell me={me} links={ORG_NAV}>{children}</Shell>;
}
