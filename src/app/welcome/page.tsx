import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe, HOME } from "@/lib/session";
import AuthShell from "@/components/auth/AuthShell";
import WelcomeWizard from "./WelcomeWizard";

export const metadata = { title: "Welcome", robots: { index: false } };

const LABEL: Record<string, string> = { org_admin: "Yard or aggregator", buyer: "Recycler", producer: "Producer or PRO", regulator: "County or NEMA", driver: "Driver" };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ change?: string; as?: string }> }) {
  const me = await getMe();
  if (!me) redirect("/login");
  if (me.org_id) redirect(HOME[me.role]);
  const { change, as } = await searchParams;

  if (me.onboarded && me.requested_role && !change) {
    return (
      <AuthShell title="Request sent" subtitle={`You asked for ${LABEL[me.requested_role] ?? me.requested_role} access${me.requested_org ? ` for ${me.requested_org}` : ""}.`}
        footer={<Link href="/welcome?change=1">Change my request</Link>}>
        <div className="stack">
          <p style={{ margin: 0 }}>A MatXchange admin checks every organization account, usually within one working day. You&apos;ll get access the next time you sign in after it&apos;s approved.</p>
          <p style={{ margin: 0 }}>Meanwhile you can report waste or use your collector wallet.</p>
          <div className="inline">
            <Link className="btn" href="/reports/new">Report waste</Link>
            <Link className="btn secondary" href="/me">Open my wallet</Link>
          </div>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={me.full_name ? `Welcome, ${me.full_name.split(" ")[0]}` : "Welcome to MatXchange"} subtitle="Two quick questions and you're in.">
      <WelcomeWizard name={me.full_name ?? ""} preset={as} />
    </AuthShell>
  );
}
