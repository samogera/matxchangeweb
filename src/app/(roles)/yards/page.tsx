import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Yards and aggregators: weigh, pay and sell",
  description: "Weigh-ins with receipts, collector payouts to mobile money, stock, batches, marketplace sales and truck tracking for scrap yards in Kenya.",
  alternates: { canonical: "/yards" },
  openGraph: { title: "Yards and aggregators: weigh, pay and sell | MatXchange", description: "Weigh-ins with receipts, collector payouts to mobile money, stock, batches, marketplace sales and truck tracking for scrap yards in Kenya.", url: "https://matxchange.co.ke/yards" },
};

export default function Page() {
  return <RolePage r={ROLES["yards"]} />;
}
