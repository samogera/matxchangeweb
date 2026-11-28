import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, HOME } from "@/lib/session";
import Truck from "@/components/Truck";
import Landing from "./(marketing)/Landing";

export default async function Home() {
  const me = await getMe().catch(() => null);
  if (me) {
    if (!me.org_id && !["super_admin", "collector", "regulator"].includes(me.role)) {
      return (
        <main>
          <div className="card">
            <h1>Almost there</h1>
            <p>Your account isn&apos;t linked to an organization yet. Ask your organization admin to invite you.</p>
            <Link className="btn secondary" href="/reports/new">Report waste meanwhile</Link>
          </div>
        </main>
      );
    }
    redirect(HOME[me.role]);
  }
  return <Landing truck={<Truck pct={82} label="Truck 82% loaded with PET bales" />} />;
}
