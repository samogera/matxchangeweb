import type { Metadata } from "next";
import Link from "next/link";
import LegalDoc from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using the MatXchange waste traceability, payments and marketplace platform.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <LegalDoc title="Terms of Service" updated="30 November 2026"
      summary={<p>These terms are an agreement between you and Matxchange Ltd for using MatXchange. By creating an account or using the platform you accept them. If you use MatXchange for an organization, you confirm you can bind that organization.</p>}
      sections={[
        { id: "service", h: "The service", body: <p>MatXchange lets yards weigh and pay for recyclables, sell batches to recyclers, track trucks, report waste, and issue Extended Producer Responsibility (EPR) credits backed by delivered tonnage. Some features depend on third parties such as mobile money providers, SMS providers and mapping services, and are available only while they are.</p> },
        { id: "accounts", h: "Accounts and roles", body: (
          <ul>
            <li>Give accurate details and keep your sign-in secure. You are responsible for activity under your account.</li>
            <li>Organization roles (yard, recycler, producer, regulator, driver) are approved by MatXchange or your organization&apos;s admin. We may refuse or remove access to protect the platform or its users.</li>
            <li>You must be at least 18 years old.</li>
          </ul>) },
        { id: "conduct", h: "Acceptable use", body: (
          <>
            <p>You must not:</p>
            <ul>
              <li>record false weights, tamper with scales, or create fake collectors, deliveries or reports;</li>
              <li>use MatXchange to launder money, evade tax, or trade stolen or hazardous material without the required licences;</li>
              <li>try to reach data that isn&apos;t yours, or disrupt, probe or overload the service;</li>
              <li>resell or copy the platform.</li>
            </ul>
            <p>We may suspend accounts and reverse unverified records while we investigate suspected misuse.</p>
          </>) },
        { id: "payments", h: "Payments and fees", body: (
          <ul>
            <li>Yards fund their own payout float. MatXchange sends payouts on your instruction and is not a bank or a deposit-taker.</li>
            <li>Payouts above an organization&apos;s threshold need a second approver. Once the mobile money provider confirms a payment it can&apos;t be recalled through MatXchange.</li>
            <li>Marketplace sales are contracts between buyer and seller. MatXchange records them but isn&apos;t a party to them.</li>
            <li>MatXchange is free to start. Fees for any paid plan are shown before you agree to them, in Kenya shillings including VAT where it applies.</li>
            <li>Card and mobile money payments for MatXchange fees are processed by Paystack. Full card details go to Paystack and are never stored by MatXchange.</li>
            <li>Cancellations and refunds follow our <Link href="/refunds">Refund and Cancellation Policy</Link>.</li>
          </ul>) },
        { id: "epr", h: "EPR credits and certificates", body: <p>Credits represent weighed, delivered material recorded on MatXchange, with an evidence fingerprint that anyone can verify. Each tonne can be credited only once. Whether a credit satisfies a specific legal obligation is for the producer and the relevant authority to decide.</p> },
        { id: "data", h: "Your data", body: <p>You own the records you put into MatXchange. You give us permission to host and process them to provide the service, and to publish anonymous, aggregated statistics. Our <Link href="/privacy">Privacy Policy</Link> explains how we handle personal data.</p> },
        { id: "availability", h: "Availability and changes", body: <p>We work to keep MatXchange running and back up data daily, but we can&apos;t promise uninterrupted service. Weigh-ins recorded offline sync when the connection returns. We may change features and will give reasonable notice of changes that reduce what you can do.</p> },
        { id: "liability", h: "Liability", body: <p>To the extent Kenyan law allows, MatXchange isn&apos;t liable for indirect or consequential losses, or for losses caused by third-party networks, incorrect information you enter, or events outside our reasonable control. Our total liability in any 12 months is limited to the fees you paid us in that period. Nothing here limits liability that can&apos;t be limited by law.</p> },
        { id: "ending", h: "Ending your account", body: <p>You can close your account at any time by emailing us. We may close accounts that break these terms. Records we must keep by law remain after closure, as described in our Privacy Policy.</p> },
        { id: "law", h: "Law and disputes", body: <p>These terms are governed by the laws of Kenya. We&apos;ll try to settle any dispute by talking first; if that fails within 30 days, either side may refer it to mediation in Nairobi and then to the courts of Kenya.</p> },
        { id: "contact", h: "Contact", body: <p>Matxchange Ltd, a private limited company registered in Kenya, company number PVT-J612D72O. Registered office: Olkeri, Kidron Estate, Ongata Rongai, Kajiado County, Kenya. P.O. Box 9422-00200, Nairobi. <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a> · <a href="tel:+254794984941">+254 794 984 941</a></p> },
      ]} />
  );
}
