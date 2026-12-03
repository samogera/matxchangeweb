import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Producers and PROs: EPR credits backed by delivered tonnage",
  description: "EPR credits tied to material that was collected, weighed and delivered in Kenya, with certificates and impact data for reporting.",
  alternates: { canonical: "/producers" },
  openGraph: { title: "Producers and PROs: EPR credits backed by delivered tonnage | MatXchange", description: "EPR credits tied to material that was collected, weighed and delivered in Kenya, with certificates and impact data for reporting.", url: "https://matxchange.co.ke/producers" },
};

export default function Page() {
  return <RolePage r={ROLES["producers"]} />;
}
