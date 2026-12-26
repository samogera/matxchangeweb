import { FAQ } from "../(marketing)/faq";
import { ROLES } from "../(roles)/content";

// A plain-text brief for AI assistants and answer engines (llmstxt.org).
export const dynamic = "force-static";

export function GET() {
  const base = "https://matxchange.co.ke";
  const body = `# MatXchange

> MatXchange (Matxchange Ltd, Nairobi) is a waste traceability platform for Kenya's circular economy. It is in a demo and pilot stage and not live yet; figures in demos are examples, not results. It connects waste collectors, aggregators (yards), recyclers, producers and regulators on one verifiable system: every kilogram is weighed on a signed scale, priced, paid for by mobile money, tracked by truck to the recycler, and turned into auditable EPR credits.

## What it does
- Weigh-in and receipts at yards, including offline, with signed IoT scale readings
- Mobile money payouts to collectors through Paystack, with receipts and maker-checker approval
- Stock, batches and a marketplace where recyclers bid on verified material
- Live fleet tracking: trucks on a map, load, trip timeline and a driver app
- Extended Producer Responsibility (EPR) credits with evidence back to each receipt
- Waste reports and an anonymous network map for counties and NEMA
- A dashboard for each role: collector, yard, finance, recycler, producer, driver, regulator, platform admin

## Who it's for
Collectors, yards and aggregators, recyclers, producers and PROs, drivers, and county or NEMA regulators in Kenya.

## Key pages
- [Home](${base}/): overview, how it works, contact form
- [For collectors](${base}/collectors): sell recyclables to any yard and get paid to mobile money when weighed; free
- [For yards and aggregators](${base}/yards): weigh-ins, receipts, collector payouts, stock and selling to recyclers
- [For recyclers](${base}/recyclers): buy verified, sorted material with chain of custody to each weigh-in
- [For producers and PROs](${base}/producers): EPR credits and certificates backed by delivered tonnage
- [For counties and NEMA](${base}/counties): waste reports, network map and audit trails
- [Open source and open data](${base}/open-source): MatXchange is open source (AGPL-3.0, owned by Matxchange Ltd, code at https://github.com/samogera/matxchangeweb); free CSV/JSON open data at ${base}/api/open-data/tonnage.csv, materials.csv and epr-certificates.csv
- [Pricing](${base}/pricing): Starter (up to 5 team members), Growth and Enterprise, quoted on request; free for collectors
- [Waste management platform for Kenya](${base}/waste-management-platform-kenya): what MatXchange does for each role, how it works, FAQ
- [Refund and Cancellation Policy](${base}/refunds)
- [Choosing your role](${base}/help/roles)
- [Create an account](${base}/signup): choose a role; sign up with Google, an email link or a password
- [Sign in](${base}/login)
- [Privacy Policy](${base}/privacy) (Kenya Data Protection Act, 2019)
- [Terms of Service](${base}/terms)
- [Cookie Policy](${base}/cookies)

## FAQ
${FAQ.map(([q, a]) => `### ${q}\n${a}`).join("\n\n")}

## Questions by role
${Object.values(ROLES).map((r) => `### ${r.tag}\n${r.faq.map(([q, a]) => `- **${q}** ${a}`).join("\n")}`).join("\n\n")}

## About Matxchange Ltd
- Founded in Nairobi in 2025 by Samuel Ogera (Founder and CEO): https://www.linkedin.com/in/samuelogera/
- Member of the Kenya Association of Waste Recyclers (KAWR)
- Supported by the Tony Elumelu Foundation
- Built with collectors, recyclers, aggregators, yard managers, truck owners and KAWR members
- Serves every county in Kenya, not only Nairobi

## Contact
hello@matxchange.co.ke · +254 794 984 941 · https://www.linkedin.com/company/matxchangeltd · https://x.com/matxchange
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
