import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/buyer");
  return <Shell me={me} links={[["/buyer", "Marketplace", "market"], ["/buyer/orders", "My orders", "orders"]]}>{children}</Shell>;
}
