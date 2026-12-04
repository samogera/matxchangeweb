import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Waste data for counties and NEMA in Kenya",
  description: "Waste reports, a network map and audit trails for county governments and NEMA, built from verified weigh-ins across Kenya's recycling chain.",
  alternates: { canonical: "/counties" },
  openGraph: { type: "website", title: "Waste data for counties and NEMA in Kenya | MatXchange", description: "Waste reports, a network map and audit trails for county governments and NEMA, built from verified weigh-ins across Kenya's recycling chain.", url: "https://matxchange.co.ke/counties", siteName: "MatXchange", locale: "en_KE" },
  twitter: { card: "summary_large_image", title: "Waste data for counties and NEMA in Kenya | MatXchange", description: "Waste reports, a network map and audit trails for county governments and NEMA, built from verified weigh-ins across Kenya's recycling chain." },
};

export default function Page() {
  return <RolePage r={ROLES["counties"]} />;
}
