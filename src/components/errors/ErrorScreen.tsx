import Link from "next/link";

/** Full-page message for 404s, server errors and access problems: what happened, and where to go next. */
export default function ErrorScreen({ code, title, children, actions }: {
  code: string; title: string; children: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <main className="errpage">
      <Link href="/" className="err-logo" aria-label="MatXchange home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mx-logo.webp" alt="" width={44} height={27} />
      </Link>
      <div className="err-body">
        <p className="err-code">{code}</p>
        <h1>{title}</h1>
        <div className="err-text">{children}</div>
        <div className="err-actions">{actions ?? <><Link className="btn" href="/">Go to MatXchange</Link><a className="btn secondary" href="mailto:hello@matxchange.co.ke">Email support</a></>}</div>
      </div>
      <p className="err-foot">Matxchange Ltd · <Link href="/help/roles">Help</Link> · <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a></p>
    </main>
  );
}
