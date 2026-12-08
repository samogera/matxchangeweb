import type { Metadata } from "next";
import Link from "next/link";
import LegalDoc from "@/components/legal/LegalDoc";
import PartnerForm from "./PartnerForm";

export const metadata: Metadata = {
  title: "Receive waste reports for your area",
  description: "County governments, agencies, waste companies and NGOs can receive MatXchange waste reports from residents in the areas they cover, free.",
  alternates: { canonical: "/report-partners" },
};

export default function ReportPartners() {
  return (
    <LegalDoc title="Receive waste reports for your area" updated="8 December 2026"
      summary={<p>Residents, collectors and yards report dumping, full collection points and other waste problems on MatXchange. If your organization handles waste in an area, those reports can come straight to you, free.</p>}
      sections={[
        { id: "who", h: "Who can apply", body: (
          <ul>
            <li>County governments and their environment departments</li>
            <li>National agencies, such as NEMA</li>
            <li>Waste collection and recycling companies, including those contracted by a county</li>
            <li>NGOs, community groups and youth groups that clean up and collect waste</li>
          </ul>) },
        { id: "how", h: "How it works", body: (
          <ol>
            <li>Apply below with the counties or regions you cover and the kinds of waste you handle.</li>
            <li>We check your details and reply within 2 working days.</li>
            <li>Once approved, your team gets accounts. New reports in your area arrive in your inbox with the location, photos and kind of waste.</li>
            <li>You update each report (under review, action taken, closed), and the person who reported it is told at each step.</li>
          </ol>) },
        { id: "cost", h: "Cost and data", body: <p>Receiving and handling reports is free. Reports include only what the reporter chose to share; you see the reports for your area, nothing else. See our <Link href="/privacy">Privacy Policy</Link>.</p> },
        { id: "apply", h: "Apply", body: <PartnerForm /> },
      ]} />
  );
}
