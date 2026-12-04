import type { Metadata } from "next";
import RolePage from "../RolePage";
import { ROLES } from "../content";

export const metadata: Metadata = {
  title: "Recyclers in Kenya: buy traceable recyclable material",
  description: "Buy verified, sorted recyclables from yards across Kenya, follow every truck to your gate, and get a chain of custody back to each weigh-in.",
  alternates: { canonical: "/recyclers" },
  openGraph: { type: "website", title: "Recyclers in Kenya: buy traceable recyclable material | MatXchange", description: "Buy verified, sorted recyclables from yards across Kenya, follow every truck to your gate, and get a chain of custody back to each weigh-in.", url: "https://matxchange.co.ke/recyclers", siteName: "MatXchange", locale: "en_KE", images: [{ url: "/brand/sol-recycler.webp", alt: "Recyclers" }] },
  twitter: { card: "summary_large_image", title: "Recyclers in Kenya: buy traceable recyclable material | MatXchange", description: "Buy verified, sorted recyclables from yards across Kenya, follow every truck to your gate, and get a chain of custody back to each weigh-in." },
};

export default function Page() {
  return <RolePage r={ROLES["recyclers"]} />;
}
