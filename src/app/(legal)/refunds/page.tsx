import type { Metadata } from "next";
import Link from "next/link";
import LegalDoc from "@/components/legal/LegalDoc";

export const metadata: Metadata = {
  title: "Refund and Cancellation Policy",
  description: "How cancellations and refunds work for MatXchange fees, payouts to collectors and marketplace sales, and how to ask for a refund.",
  alternates: { canonical: "/refunds" },
};

export default function Refunds() {
  return (
    <LegalDoc title="Refund and Cancellation Policy" updated="30 November 2026"
      summary={<p>This policy explains when Matxchange Ltd refunds money paid to us, how to cancel a paid plan, and what happens with payouts and marketplace sales that pass through MatXchange. It forms part of our <Link href="/terms">Terms of Service</Link>.</p>}
      sections={[
        { id: "what", h: "What this policy covers", body: (
          <ul>
            <li><b>MatXchange fees</b>: plan, subscription or service fees that your organization pays to Matxchange Ltd.</li>
            <li><b>Payouts</b>: money a yard or business sends to collectors or suppliers through MatXchange from its own funds.</li>
            <li><b>Marketplace sales</b>: material bought and sold between organizations on MatXchange.</li>
          </ul>) },
        { id: "payment", h: "How fees are paid", body: (
          <>
            <p>MatXchange is free to start. If your organization chooses a paid plan, the price, billing period and what is included are shown in Kenya shillings, including VAT where it applies, before you pay.</p>
            <p>Card and mobile money payments are processed securely by <b>Paystack</b>. Your full card details go straight to Paystack and are never stored by MatXchange. You can also pay by bank transfer to Matxchange Ltd&apos;s company account using the invoice reference.</p>
          </>) },
        { id: "cancel", h: "Cancelling a paid plan", body: (
          <ul>
            <li>You can cancel at any time from your organization settings or by emailing <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a>.</li>
            <li>Cancellation stops the next renewal. Your plan stays active until the end of the period you have already paid for, and your records remain available to export.</li>
            <li>We do not charge a cancellation fee.</li>
          </ul>) },
        { id: "eligible", h: "When we refund fees", body: (
          <>
            <p>We refund MatXchange fees in full when:</p>
            <ul>
              <li>you were charged twice for the same invoice or period;</li>
              <li>you were charged after you cancelled, or for a plan you did not choose;</li>
              <li>the amount charged is different from the price shown when you agreed to pay;</li>
              <li>you cancel within 7 days of your first payment for a new paid plan.</li>
            </ul>
            <p>If MatXchange is unavailable for more than 3 days in a row because of a fault on our side, we credit or refund the unused part of that period. Fees for periods already used are otherwise not refundable, except where Kenyan law, including the Consumer Protection Act, 2012, gives you a right to a refund.</p>
          </>) },
        { id: "how", h: "How to ask for a refund", body: (
          <ol>
            <li>Email <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a> or call <a href="tel:+254794984941">+254 794 984 941</a> within 30 days of the payment.</li>
            <li>Include your organization name, the invoice or receipt number, the payment date and amount, and the reason.</li>
            <li>We reply within 2 business days and decide within 5 business days.</li>
            <li>Approved refunds go back to the original payment method: card, mobile money or bank account. Card and mobile money refunds usually arrive within 5–10 business days, depending on your bank or provider.</li>
          </ol>) },
        { id: "payouts", h: "Payouts to collectors and suppliers", body: (
          <>
            <p>Payouts are sent on your organization&apos;s instruction from funds you provide. Once the mobile money provider or bank confirms a payout, MatXchange cannot reverse it.</p>
            <p>If a payout went to the wrong number or the wrong amount was sent, tell us straight away. We will share the transaction record and help you ask the provider for a reversal, but the decision belongs to the provider and the recipient. Payout charges set by the provider are not refundable.</p>
          </>) },
        { id: "market", h: "Marketplace sales", body: (
          <p>Sales on the MatXchange marketplace are agreements between the buyer and the seller. Questions about weight, grade, delivery or payment are settled between them. MatXchange can share the weigh-in, delivery and payment records to help resolve them, but it is not a party to the sale and does not refund the price of material.</p>) },
        { id: "chargebacks", h: "Card disputes", body: (
          <p>If you believe a card or mobile money charge from Matxchange Ltd is wrong, please contact us first so we can fix it quickly. If you raise a dispute with your bank, we will respond with the invoice and usage records.</p>) },
        { id: "contact", h: "Contact", body: (
          <p>
            Matxchange Ltd, company number PVT-J612D72O. Registered office: Olkeri, Kidron Estate, Ongata Rongai, Kajiado County, Kenya. P.O. Box 9422-00200, Nairobi.<br />
            <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a> · <a href="tel:+254794984941">+254 794 984 941</a> · Monday to Friday, 9:00–17:00 EAT.
          </p>) },
      ]} />
  );
}
