import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "EPR compliance in Kenya: credits backed by real tonnage",
  description: "Meet Extended Producer Responsibility (EPR) obligations in Kenya with credits and certificates traced to delivered, weighed material. For producers and PROs.",
  alternates: { canonical: "/producers" },
  openGraph: { type: "website", title: "EPR compliance in Kenya: credits backed by real tonnage | MatXchange", description: "Meet Extended Producer Responsibility (EPR) obligations in Kenya with credits and certificates traced to delivered, weighed material. For producers and PROs.", url: "https://matxchange.co.ke/producers", siteName: "MatXchange", locale: "en_KE" },
  twitter: { card: "summary_large_image", title: "EPR compliance in Kenya: credits backed by real tonnage | MatXchange", description: "Meet Extended Producer Responsibility (EPR) obligations in Kenya with credits and certificates traced to delivered, weighed material. For producers and PROs." },
};

export default function Page() {
  return <RolePage r={ROLES["producers"]} />;
}
