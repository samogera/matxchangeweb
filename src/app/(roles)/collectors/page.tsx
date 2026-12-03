import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Collectors: sell recyclables, get paid to mobile money",
  description: "Log pickups with photo and location, sell to any yard on MatXchange and get paid to mobile money when your material is weighed. Free for collectors.",
  alternates: { canonical: "/collectors" },
  openGraph: { title: "Collectors: sell recyclables, get paid to mobile money | MatXchange", description: "Log pickups with photo and location, sell to any yard on MatXchange and get paid to mobile money when your material is weighed. Free for collectors.", url: "https://matxchange.co.ke/collectors" },
};

export default function Page() {
  return <RolePage r={ROLES["collectors"]} />;
}
