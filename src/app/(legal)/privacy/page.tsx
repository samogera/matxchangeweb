import type { Metadata } from "next";
import Link from "next/link";
import LegalDoc from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Matxchange Ltd collects, uses and protects personal data under Kenya's Data Protection Act, 2019.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <LegalDoc title="Privacy Policy" updated="30 November 2026"
      summary={<p>Matxchange Ltd (&ldquo;MatXchange&rdquo;, &ldquo;we&rdquo;) runs a platform that records, pays for and traces recyclable material in Kenya. We collect only what we need to do that, we never sell personal data, and you can ask to see, correct or delete yours at any time. This policy follows Kenya&apos;s Data Protection Act, 2019 and its regulations.</p>}
      sections={[
        { id: "who", h: "Who we are", body: <p>Matxchange Ltd, Nairobi, Kenya, is the data controller for personal data processed through matxchange.co.ke and the MatXchange web and mobile apps. Contact our data protection lead at <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a>.</p> },
        { id: "collect", h: "What we collect", body: (
          <ul>
            <li><b>Account details:</b> name, email, phone number, organization, role, and how you sign in (email and password, Google or company single sign-on).</li>
            <li><b>Collector records:</b> name, mobile money number, national ID number where a yard must verify identity, and the material you deliver: weights, grades, prices, receipts and photos taken at the scale.</li>
            <li><b>Payment details:</b> mobile money transaction references and, for bank accounts or cards, only the bank or card brand and the last four digits. We never store full card or account numbers.</li>
            <li><b>Location:</b> GPS positions from drivers&apos; phones while a trip is active, yard and recycler addresses, and, only if a collector agrees, an approximate home-area point rounded to about 100 metres for the network map.</li>
            <li><b>Waste reports:</b> what you report, where, and any photos you add.</li>
            <li><b>Technical data:</b> IP address, device and browser type, sign-in times and security logs.</li>
            <li><b>Messages:</b> what you send us through the contact form or by email.</li>
          </ul>) },
        { id: "use", h: "How we use it and why we're allowed to", body: (
          <ul>
            <li>To run your account, weigh-ins, payouts, sales, trips and certificates (<i>performance of a contract</i>).</li>
            <li>To keep tamper-evident records for audits, Extended Producer Responsibility (EPR) reporting, tax and anti-fraud checks (<i>legal obligation</i> and <i>legitimate interests</i>).</li>
            <li>To share anonymous, aggregated impact figures with producers, counties and NEMA (<i>legitimate interests</i>; no one can be identified from these).</li>
            <li>To show collectors on the network map, live driver tracking for fleet owners, and optional analytics cookies (<i>consent</i>, which you can withdraw at any time).</li>
            <li>To answer messages and send service notices such as payout receipts by SMS (<i>performance of a contract</i>). We send marketing only if you opt in.</li>
          </ul>) },
        { id: "share", h: "Who we share it with", body: (
          <>
            <p>Only with people who need it to deliver the service, under written agreements that require them to protect it:</p>
            <ul>
              <li><b>Paystack</b> to process card and mobile money payments for MatXchange fees. Card details go straight to Paystack and we never see or store the full card number.</li>
              <li><b>Mobile money providers</b> (such as Safaricom) to pay collectors, and <b>Africa&apos;s Talking</b> to send SMS receipts and alerts.</li>
              <li><b>Resend</b> to send account and notification emails.</li>
              <li><b>Supabase</b> (database, sign-in and file storage) and <b>Vercel</b> (website hosting).</li>
              <li><b>Google</b> or your employer&apos;s identity provider, only if you choose to sign in with them.</li>
              <li><b>Map services</b>: map pictures load from Esri and OpenStreetMap, place search and addresses come from Photon (komoot), and routes from OSRM. When you use a map they receive your IP address and the area or place you look at or search for, not your name or account.</li>
              <li><b>Unsplash</b> serves some photos on our home page and example photos in the marketplace, so it receives your IP address when you open those pages.</li>
              <li><b>Organizations you work with on the platform:</b> a yard sees its collectors&apos; deliveries and payouts; a recycler sees the batches and trucks it buys from; a producer sees the evidence behind EPR credits it owns.</li>
              <li><b>Regulators</b> (county governments, NEMA) see waste reports and anonymous network points, or more where the law requires it.</li>
            </ul>
            <p>We don&apos;t sell personal data or share it for advertising. When a batch is anchored on the Stellar blockchain, only a cryptographic fingerprint of the evidence is published, never names, phone numbers or locations.</p>
          </>) },
        { id: "transfers", h: "Transfers outside Kenya", body: <p>Some of our providers store data in data centres outside Kenya. Where that happens we rely on the safeguards in sections 48 to 50 of the Data Protection Act, 2019: appropriate contractual protections, encryption in transit and at rest, and providers with recognised security certifications.</p> },
        { id: "keep", h: "How long we keep it", body: (
          <ul>
            <li>Weigh-in receipts, payouts, invoices and EPR evidence: 7 years, to meet tax, audit and EPR rules.</li>
            <li>Driver GPS pings: 90 days, then only the trip summary remains.</li>
            <li>Contact-form messages: 2 years.</li>
            <li>Account details: while your account is open, then up to 12 months after closure unless a record above must be kept longer.</li>
          </ul>) },
        { id: "rights", h: "Your rights", body: (
          <>
            <p>Under the Data Protection Act, 2019 you can ask to be informed about how we use your data; see it; correct it; have it deleted where we no longer need it; object to or restrict its use; get a copy you can take elsewhere; and withdraw consent at any time.</p>
            <p>Email <a href="mailto:hello@matxchange.co.ke?subject=Data%20request">hello@matxchange.co.ke</a>. We reply within 7 days and complete requests within 30. If you&apos;re unhappy with our answer you can complain to the <a href="https://www.odpc.go.ke" target="_blank" rel="noopener noreferrer">Office of the Data Protection Commissioner</a>.</p>
          </>) },
        { id: "security", h: "How we protect it", body: <p>Encryption in transit and at rest, row-level access rules so each organization sees only its own records, two-person approval for payouts, signed scale readings, an append-only audit log of every change, and secrets kept in an encrypted vault. If a breach puts your data at risk we notify the Data Commissioner within 72 hours and tell you without delay.</p> },
        { id: "children", h: "Children", body: <p>MatXchange is for people aged 18 and over. Yards must not register collectors under 18. If you believe a child&apos;s data is on the platform, tell us and we&apos;ll remove it.</p> },
        { id: "cookies", h: "Cookies", body: <p>See our <Link href="/cookies">Cookie Policy</Link> for what we set and how to change your choices.</p> },
        { id: "changes", h: "Changes to this policy", body: <p>We&apos;ll post any change here and update the date above. If a change materially affects you, we&apos;ll tell you by email or SMS before it takes effect.</p> },
      ]} />
  );
}
