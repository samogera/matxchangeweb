import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getMe } from "@/lib/session";
import { fullNav } from "@/lib/nav";

export default async function RegulatorLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  if (!me) redirect("/login");
  return <Shell me={me} links={fullNav(me.role)}>{children}</Shell>;
}
