import type { Metadata } from "next";
import Link from "next/link";
import { ROLE_CHOICES, ROLE_GUIDE, ROLE_ICON } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Help: choosing your role",
  description: "Collector, yard, recycler, producer, county or NEMA, or driver: what each MatXchange role gets and how to join.",
  alternates: { canonical: "/help/roles" },
};

export default function RolesHelp() {
  return (
    <article className="legal-doc help-doc">
      <h1>Choosing your role</h1>
      <p className="legal-date">Help centre</p>
      <div className="legal-summary"><p>Pick the role that matches what you do every day. Collectors can start straight away. Every other role is checked by MatXchange, usually within one working day, so each organization sees only its own records. You can change your request at any time before it&apos;s approved.</p></div>
      <div className="help-grid">
        {ROLE_CHOICES.map((r) => {
          const g = ROLE_GUIDE[r.key];
          return (
            <section key={r.key} id={r.key} className="help-card">
              <span className="rc-ic lg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ROLE_ICON[r.key]} /></svg></span>
              <h2>{r.label}</h2>
              <p className="help-who">{g.who}</p>
              <ul>{g.get.map((x) => <li key={x}>{x}</li>)}</ul>
              <dl>
                <dt>You&apos;ll need</dt><dd>{g.need}</dd>
                <dt>Approval</dt><dd>{g.approval}</dd>
              </dl>
              <Link className="help-cta" href={`/signup`}>Join as {r.label.toLowerCase()}</Link>
            </section>
          );
        })}
      </div>
      <h2>Still not sure?</h2>
      <p>Email <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a> or use the <Link href="/#contact">contact form</Link> and tell us what you do. We&apos;ll set up the right account with you.</p>
    </article>
  );
}
