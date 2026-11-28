import Link from "next/link";
import type { Me } from "@/lib/session";
import { signOut } from "@/lib/actions";
import SideNav from "./SideNav";
import { BrandMark } from "./BrandMark";

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Platform admin", org_admin: "Admin", yard_operator: "Yard operator", finance: "Finance",
  collector: "Collector", buyer: "Buyer", producer: "Producer", auditor: "Auditor",
};

export default function Shell({ me, links, children }: { me: Me; links: [string, string][]; children: React.ReactNode }) {
  return (
    <div className="app">
      <aside className="side">
        <Link href="/" className="brand" aria-label="MatXchange home">
          <BrandMark />
          <span className="brand-name">MatXchange</span>
        </Link>
        <SideNav links={links} />
        <div className="side-foot">
          <div className="who-name">{me.full_name ?? "Signed in"}</div>
          <div className="who-org">{ROLE_LABEL[me.role]}{me.org_name ? `, ${me.org_name}` : ""}</div>
          <form action={signOut}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="content">
        <main>{children}</main>
      </div>
    </div>
  );
}
