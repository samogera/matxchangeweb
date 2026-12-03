import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Recyclers: buy traceable recyclable material",
  description: "Bid on weighed, verified batches from Kenyan yards, follow every truck to your gate and pay invoices by card or mobile money.",
  alternates: { canonical: "/recyclers" },
  openGraph: { title: "Recyclers: buy traceable recyclable material | MatXchange", description: "Bid on weighed, verified batches from Kenyan yards, follow every truck to your gate and pay invoices by card or mobile money.", url: "https://matxchange.co.ke/recyclers" },
};

export default function Page() {
  return <RolePage r={ROLES["recyclers"]} />;
}
