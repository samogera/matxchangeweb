import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import CookieConsent from "@/components/legal/CookieConsent";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
// Close to the condensed lettering on Kenyan number plates.
const plate = Barlow_Condensed({ subsets: ["latin"], variable: "--font-plate", display: "swap", weight: ["600"] });

const SITE = "https://matxchange.co.ke";
const DESCRIPTION = "MatXchange weighs, pays and tracks recyclables across Kenya: M-Pesa payouts to collectors in minutes, live truck tracking and verified EPR credits for producers.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "MatXchange: waste traceability and M-Pesa payouts for Kenya", template: "%s · MatXchange" },
  description: DESCRIPTION,
  applicationName: "MatXchange",
  keywords: ["waste management Kenya", "recycling marketplace", "EPR Kenya", "extended producer responsibility", "waste traceability",
    "M-Pesa payouts", "scrap yard software", "waste pickers", "NEMA", "circular economy Africa", "fleet tracking"],
  authors: [{ name: "MatXchange" }],
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: SITE, siteName: "MatXchange", title: "MatXchange · Every kilo, traced", description: DESCRIPTION, locale: "en_KE" },
  twitter: { card: "summary_large_image", title: "MatXchange · Every kilo, traced", description: DESCRIPTION },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/favicon-48.png", sizes: "48x48" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#323033" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${plate.variable}`}>
      <body>
        {children}<CookieConsent />
        {/* Vercel Web Analytics and Speed Insights (cookie-free). Turn both on in the Vercel project to start collecting. */}
        {process.env.VERCEL === "1" && <>
          <script defer src="/_vercel/insights/script.js" />
          <script defer src="/_vercel/speed-insights/script.js" />
        </>}
      </body>
    </html>
  );
}
