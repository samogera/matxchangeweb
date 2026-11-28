"use client";
import "./globals.css";
import ErrorScreen from "@/components/errors/ErrorScreen";

// Last-resort screen when the whole app fails to start.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <ErrorScreen code="500" title="MatXchange couldn't start"
          actions={<><button className="btn" onClick={() => reset()}>Try again</button><a className="btn secondary" href="/">Reload the site</a></>}>
          <p>Something stopped the app from loading. Try again, and if it keeps happening email hello@matxchange.co.ke{error.digest ? <> with reference <code>{error.digest}</code></> : null}.</p>
        </ErrorScreen>
      </body>
    </html>
  );
}
