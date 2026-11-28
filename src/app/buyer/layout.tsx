import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { fullNav } from "@/lib/nav";

export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/buyer");
  return <Shell me={me} links={fullNav("buyer")}>{children}</Shell>;
}
