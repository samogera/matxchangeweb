import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Waste collectors in Kenya: sell recyclables, get paid fast",
  description: "Log pickups with photo and location, sell to any yard on MatXchange and get paid to M-Pesa or other mobile money when your material is weighed. Free for collectors in Kenya.",
  alternates: { canonical: "/collectors" },
  openGraph: { type: "website", title: "Waste collectors in Kenya: sell recyclables, get paid fast | MatXchange", description: "Log pickups with photo and location, sell to any yard on MatXchange and get paid to M-Pesa or other mobile money when your material is weighed. Free for collectors in Kenya.", url: "https://matxchange.co.ke/collectors", siteName: "MatXchange", locale: "en_KE", images: [{ url: "/brand/sol-collector.webp", alt: "Collectors" }] },
  twitter: { card: "summary_large_image", title: "Waste collectors in Kenya: sell recyclables, get paid fast | MatXchange", description: "Log pickups with photo and location, sell to any yard on MatXchange and get paid to M-Pesa or other mobile money when your material is weighed. Free for collectors in Kenya." },
};

export default function Page() {
  return <RolePage r={ROLES["collectors"]} />;
}
