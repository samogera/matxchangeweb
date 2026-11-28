import Link from "next/link";
import ErrorScreen from "@/components/errors/ErrorScreen";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <ErrorScreen code="404" title="This page isn't here"
      actions={<><Link className="btn" href="/">Go to your dashboard</Link><Link className="btn secondary" href="/help/roles">Help centre</Link></>}>
      <p>The link may be old, or the page may have moved. If you followed a receipt, trip or report link, check you&apos;re signed in to the right account.</p>
    </ErrorScreen>
  );
}
