import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";

export default async function YardLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/yard");
  return (
    <Shell me={me} links={[["/yard", "Weigh-in"], ["/yard/receipts", "Receipts"], ["/yard/collectors", "Collectors"], ["/yard/batches", "Batches"]]}>
      {children}
    </Shell>
  );
}
