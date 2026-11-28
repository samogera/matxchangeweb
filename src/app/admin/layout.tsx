import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { ADMIN_NAV } from "@/lib/nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/admin");
  return <Shell me={me} links={ADMIN_NAV}>{children}</Shell>;
}
