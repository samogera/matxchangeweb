import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Scrap yards and aggregators in Kenya: weigh, pay, sell",
  description: "Digital weigh-ins and receipts, instant mobile money payouts to collectors, stock and batches, and verified material that recyclers bid on. For scrap yards and aggregators in Kenya.",
  alternates: { canonical: "/yards" },
  openGraph: { type: "website", title: "Scrap yards and aggregators in Kenya: weigh, pay, sell | MatXchange", description: "Digital weigh-ins and receipts, instant mobile money payouts to collectors, stock and batches, and verified material that recyclers bid on. For scrap yards and aggregators in Kenya.", url: "https://matxchange.co.ke/yards", siteName: "MatXchange", locale: "en_KE", images: [{ url: "/brand/sol-aggregator.webp", alt: "Yards and aggregators" }] },
  twitter: { card: "summary_large_image", title: "Scrap yards and aggregators in Kenya: weigh, pay, sell | MatXchange", description: "Digital weigh-ins and receipts, instant mobile money payouts to collectors, stock and batches, and verified material that recyclers bid on. For scrap yards and aggregators in Kenya." },
};

export default function Page() {
  return <RolePage r={ROLES["yards"]} />;
}
