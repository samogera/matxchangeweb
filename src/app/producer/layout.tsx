import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { fullNav } from "@/lib/nav";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/producer");
  return <Shell me={me} links={fullNav("producer")}>{children}</Shell>;
}
