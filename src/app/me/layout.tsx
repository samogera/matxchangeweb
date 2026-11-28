import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function MeLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/me");
  return <Shell me={me} links={[["/me", "My earnings", "earnings"]]}>{children}</Shell>;
}
