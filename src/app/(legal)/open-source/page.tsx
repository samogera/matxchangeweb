import type { Metadata } from "next";
import Link from "next/link";
import LegalDoc from "@/components/legal/LegalDoc";
import { DATASETS } from "@/lib/openData";

const REPO = "https://github.com/samogera/matxchangeweb";
const DOC = (f: string) => `${REPO}/blob/main/${f}`;

export const metadata: Metadata = {
  title: "Open source and open data",
  description: "MatXchange is open-source software (AGPL-3.0) owned by Matxchange Ltd, with free open data on recyclables collected in Kenya. Licence, ownership, documentation, data downloads and self-hosting.",
  alternates: { canonical: "/open-source" },
};

export default function OpenSource() {
  return (
    <LegalDoc title="Open source and open data" updated="8 December 2026"
      summary={<p>MatXchange is open-source software. Anyone can read, run, change and share the code under the GNU Affero General Public License v3.0. Recycling statistics it produces are published as open data that anyone can download and reuse.</p>}
      sections={[
        { id: "licence", h: "Licence", body: (
          <>
            <p>The MatXchange source code is licensed under the <a href="https://www.gnu.org/licenses/agpl-3.0.html">GNU Affero General Public License v3.0</a> (AGPL-3.0-or-later). The full text is in the <a href={DOC("LICENSE")}>LICENSE file</a> of the <a href={REPO}>public repository</a>.</p>
            <p>The open datasets below are published under <a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Attribution 4.0</a> (CC BY 4.0). Documentation is under CC BY 4.0 too.</p>
          </>) },
        { id: "owner", h: "Who owns MatXchange", body: (
          <>
            <p>MatXchange, its source code, the MatXchange name and logo, and this website are owned by <b>Matxchange Ltd</b>, a private limited company registered in Kenya, Nairobi. Copyright © 2026 Matxchange Ltd. The source is maintained by Matxchange Ltd at <a href={REPO}>github.com/samogera/matxchangeweb</a>; see <a href={DOC("OWNERSHIP.md")}>OWNERSHIP.md</a>.</p>
            <p>Organizations own the records they enter (see our <Link href="/terms">Terms</Link>). The open licence lets you use the code; it doesn&apos;t grant use of the MatXchange name or logo for another service.</p>
          </>) },
        { id: "sdg", h: "What it does for the Sustainable Development Goals", body: (
          <ul>
            <li><b>SDG 12, responsible consumption and production</b> (12.4, 12.5, 12.6): records every kilogram collected, sorted, sold and recycled, and lets producers prove Extended Producer Responsibility with evidence.</li>
            <li><b>SDG 8, decent work</b> (8.3, 8.5, 8.10): informal waste collectors get weighed receipts, fair posted prices and mobile money payments, building a record of earnings.</li>
            <li><b>SDG 11, sustainable cities</b> (11.6): counties see where waste is collected and recovered.</li>
            <li><b>SDG 13, climate action</b> (13.2): estimates CO2e avoided by recycling for each material.</li>
          </ul>) },
        { id: "data", h: "Open data", body: (
          <>
            <p>Free to download, no account needed. Each dataset is available as CSV or JSON, or from the API at <code>/api/open-data/&lt;name&gt;</code>.</p>
            <ul>
              {Object.entries(DATASETS).map(([k, d]) => (
                <li key={k}><b>{d.title}.</b> {d.about} <a href={`/api/open-data/${k}.csv`}>CSV</a> · <a href={`/api/open-data/${k}.json`}>JSON</a></li>
              ))}
            </ul>
            <p>Open data never includes people, phone numbers, ID numbers, payments or single transactions. Organizations can also export all of their own records as CSV, JSON or Excel from inside MatXchange. Details in <a href={DOC("docs/DATA.md")}>docs/DATA.md</a>.</p>
          </>) },
        { id: "docs", h: "Documentation", body: (
          <ul>
            <li><a href={DOC("README.md")}>README</a>: what MatXchange is, how it fits together, and how to run it.</li>
            <li><a href={DOC("docs/SELF_HOSTING.md")}>Self-hosting</a>: run your own copy on open-source components only.</li>
            <li><a href={DOC("docs/ARCHITECTURE.md")}>Architecture</a>, <a href={DOC("docs/DATA.md")}>data model and exports</a>, <a href={DOC("docs/STANDARDS.md")}>standards</a>.</li>
            <li><a href={DOC("docs/PRIVACY_AND_SAFETY.md")}>Privacy and safety by design</a>, <a href={DOC("CODE_OF_CONDUCT.md")}>Code of Conduct</a>, <a href={DOC("SECURITY.md")}>security policy</a>, <a href={DOC("CONTRIBUTING.md")}>contributing</a>.</li>
            <li><Link href="/help/roles">Help for each role</Link> and the <Link href="/waste-management-platform-kenya">platform overview</Link>.</li>
          </ul>) },
        { id: "independence", h: "No lock-in", body: (
          <p>Every part MatXchange needs to run is open source: Next.js, PostgreSQL and Supabase (which can be self-hosted), Leaflet with OpenStreetMap maps. Paystack payments, Resend email and Vercel hosting are optional services with open or interchangeable alternatives; MatXchange runs without them. See <a href={DOC("docs/SELF_HOSTING.md")}>docs/SELF_HOSTING.md</a>.</p>) },
        { id: "privacy", h: "Privacy and the law", body: (
          <p>MatXchange is built to comply with Kenya&apos;s Data Protection Act, 2019 and its 2021 regulations, the Sustainable Waste Management Act, 2022 and its EPR regulations, the Computer Misuse and Cybercrimes Act, 2018 and the Consumer Protection Act, 2012, and follows the EU GDPR principles. Read our <Link href="/privacy">Privacy Policy</Link>, <Link href="/terms">Terms</Link> and <a href={DOC("docs/PRIVACY_AND_SAFETY.md")}>privacy and safety by design</a>.</p>) },
        { id: "contact", h: "Contact", body: <p>Questions about the code, the licence or the data: <a href="mailto:hello@matxchange.co.ke?subject=Open%20source">hello@matxchange.co.ke</a>. Report a security problem privately as set out in <a href={DOC("SECURITY.md")}>SECURITY.md</a>.</p> },
      ]} />
  );
}
