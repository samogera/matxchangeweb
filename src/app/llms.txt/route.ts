import { FAQ } from "../(marketing)/faq";

// A plain-text brief for AI assistants and answer engines (llmstxt.org).
export const dynamic = "force-static";

export function GET() {
  const base = "https://matxchange.co.ke";
  const body = `# MatXchange

> MatXchange (Matxchange Ltd, Nairobi) is a waste traceability platform for Kenya's circular economy. It connects waste collectors, aggregators (yards), recyclers, producers and regulators on one verifiable system: every kilogram is weighed on a signed scale, priced, paid for by mobile money, tracked by truck to the recycler, and turned into auditable EPR credits anchored on the Stellar blockchain.

## What it does
- Weigh-in and receipts at yards, including offline, with signed IoT scale readings
- Instant mobile money payouts to collectors with SMS receipts and maker-checker approval
- Stock, batches and a marketplace where recyclers bid on verified material
- Live fleet tracking: trucks on a map, load, trip timeline and a driver app
- Extended Producer Responsibility (EPR) credits with evidence back to each receipt
- Waste reports and an anonymous network map for counties and NEMA
- A dashboard for each role: collector, yard, finance, recycler, producer, driver, regulator, platform admin

## Who it's for
Collectors, yards and aggregators, recyclers, producers and PROs, drivers, and county or NEMA regulators in Kenya.

## Key pages
- [Home](${base}/): overview, how it works, contact form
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

## Contact
hello@matxchange.co.ke · https://www.linkedin.com/company/matxchangeltd · https://x.com/matxchange
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
