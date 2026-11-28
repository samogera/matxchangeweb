import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function ProducerLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/producer");
  return <Shell me={me} links={[["/producer", "EPR credits", "epr"]]}>{children}</Shell>;
}
