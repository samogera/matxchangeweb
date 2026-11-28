import Link from "next/link";
import ErrorScreen from "@/components/errors/ErrorScreen";

export const metadata = { title: "No access" };

export default function Forbidden() {
  return (
    <ErrorScreen code="403" title="You don't have access to this page"
      actions={<><Link className="btn" href="/">Go to your dashboard</Link><Link className="btn secondary" href="/help/roles">See what each role can do</Link></>}>
      <p>This area belongs to another role. Ask your organization&apos;s admin to change your role under Team & sites, or sign in with a different account.</p>
    </ErrorScreen>
  );
}
