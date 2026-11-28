import Link from "next/link";
import Shell from "@/components/Shell";
import { requirePortal } from "@/lib/session";
import { navFor } from "@/lib/nav";

export default async function FleetLayout({ children }: { children: React.ReactNode }) {
  const me = await requirePortal("/fleet");
  return (
    <Shell me={me} links={navFor(me.role)}>
      {me.has_fleet ? children : (
        <section className="card empty" style={{ maxWidth: 560 }}>
          <h1 style={{ fontSize: "1.4rem" }}>No fleet yet</h1>
          <p className="muted">Trucks, drivers and live tracking appear once your organization says it runs its own vehicles.</p>
          {me.role === "org_admin" ? <Link className="btn" href="/org/settings#fleet">Turn on fleet</Link> : <p className="muted">Ask your admin to turn it on under Team & sites.</p>}
        </section>
      )}
    </Shell>
  );
}
