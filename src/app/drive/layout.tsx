import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function DriveLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/drive");
  return <Shell me={me} links={[["/drive", "My trip", "orders"]]}>{children}</Shell>;
}
