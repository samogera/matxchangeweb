import type { Metadata } from "next";
import LegalDoc from "@/components/legal/LegalDoc";
import CookieSettingsLink from "@/components/legal/CookieSettingsLink";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "Which cookies MatXchange uses, why we use them, and how to change your cookie choices at any time.",
  alternates: { canonical: "/cookies" },
};

const ROWS: [string, string, string, string][] = [
  ["sb-…-auth-token", "Necessary", "Keeps you signed in securely", "Until you sign out, refreshed hourly"],
  ["mx_consent", "Necessary", "Remembers your cookie choices", "6 months"],
  ["mx_theme (local storage)", "Preferences", "Remembers light or dark theme on the website", "Until you clear it"],
  ["Analytics (when enabled)", "Analytics", "Counts page views anonymously so we can improve slow or confusing pages", "Up to 12 months"],
];

export default function Cookies() {
  return (
    <LegalDoc title="Cookie Policy" updated="28 November 2026"
      summary={<p>Cookies are small files a website stores in your browser. MatXchange uses as few as possible, never for advertising. You can change your choice at any time: <CookieSettingsLink />.</p>}
      sections={[
        { id: "list", h: "Cookies we use", body: (
          <div className="scroll"><table>
            <thead><tr><th>Name</th><th>Type</th><th>Purpose</th><th>Lasts</th></tr></thead>
            <tbody>{ROWS.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{i === 0 ? <code>{c}</code> : c}</td>)}</tr>)}</tbody>
          </table></div>) },
        { id: "third", h: "Third-party content", body: <p>Maps load tiles from Esri and OpenStreetMap, and some photos load from Unsplash. These services receive your IP address to deliver the content but don&apos;t set cookies through MatXchange. Signing in with Google takes you to Google, which applies its own cookie policy.</p> },
        { id: "control", h: "Your choices", body: <p>Necessary cookies are always on because sign-in and security depend on them. Preferences and analytics are off until you allow them. You can also block or delete cookies in your browser settings; if you block necessary cookies you won&apos;t be able to sign in.</p> },
        { id: "contact", h: "Questions", body: <p>Email <a href="mailto:hello@matxchange.co.ke">hello@matxchange.co.ke</a>.</p> },
      ]} />
  );
}
