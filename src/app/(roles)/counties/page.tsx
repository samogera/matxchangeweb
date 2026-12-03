import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Counties and NEMA: waste reports, maps and audit trails",
  description: "Public waste reports with photos and locations, a map of the collection network and audit trails for your county.",
  alternates: { canonical: "/counties" },
  openGraph: { title: "Counties and NEMA: waste reports, maps and audit trails | MatXchange", description: "Public waste reports with photos and locations, a map of the collection network and audit trails for your county.", url: "https://matxchange.co.ke/counties" },
};

export default function Page() {
  return <RolePage r={ROLES["counties"]} />;
}
