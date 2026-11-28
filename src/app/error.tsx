"use client";
import { useEffect } from "react";
import Link from "next/link";
import ErrorScreen from "@/components/errors/ErrorScreen";

// Shown when a page fails to load. Nothing the person entered was lost unless they were mid-way through a form.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <ErrorScreen code={offline ? "Offline" : "500"} title={offline ? "You're offline" : "Something went wrong on our side"}
      actions={<><button className="btn" onClick={() => reset()}>Try again</button><Link className="btn secondary" href="/">Go to your dashboard</Link></>}>
      {offline
        ? <p>Check your mobile data or Wi-Fi, then try again. Weigh-ins you already saved are safe.</p>
        : <p>This page couldn&apos;t load. Try again in a moment. If it keeps happening, email hello@matxchange.co.ke{error.digest ? <> and quote reference <code>{error.digest}</code></> : null}.</p>}
    </ErrorScreen>
  );
}
