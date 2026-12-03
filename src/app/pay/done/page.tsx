import type { Metadata } from "next";
import Link from "next/link";
import { paystack } from "@/lib/pay";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

const WHAT: Record<string, string> = {
  client_invoice: "The invoice is now marked paid and the seller has been credited.",
  order_invoice: "The invoice is marked paid and the seller can see it right away.",
  wallet_topup: "The money is in your payout float and ready to pay collectors.",
  plan: "Your plan is now active. Thank you for choosing MatXchange.",
};

export default async function Done({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string; t?: string; to?: string }> }) {
  const sp = await searchParams;
  const reference = sp.reference ?? sp.trxref ?? "";
  type R = { status?: string; purpose?: string; error?: string };
  const r: R = reference ? await paystack<R>({ action: "verify", reference }) : { error: "No payment reference." };
  const ok = r.status === "success";
  const back = sp.to && /^\/[a-z0-9/_-]*$/i.test(sp.to) ? sp.to : sp.t && /^[a-f0-9]{40,80}$/.test(sp.t) ? `/pay/${sp.t}` : "/";
  return (
    <main className="pay">
      <div className="pay-card pay-result">
        <span className={`pay-mark ${ok ? "ok" : "no"}`} aria-hidden="true">{ok ? "✓" : "!"}</span>
        <h1>{ok ? "Payment received" : r.status === "abandoned" || r.status === "pending" ? "Payment not finished" : "Payment didn't go through"}</h1>
        <p>{ok ? WHAT[r.purpose ?? ""] ?? "Thank you." : r.error ?? "No money was taken. You can try again, or use a different card or phone number."}</p>
        {reference && <p className="pay-note">Reference {reference}</p>}
        <Link className="btn" href={back}>{ok ? "Done" : "Try again"}</Link>
      </div>
    </main>
  );
}
