import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/admin");
  return <Shell me={me} links={[["/admin", "Organizations"], ["/admin/materials", "Materials"], ["/audit", "Audit"]]}>{children}</Shell>;
}
