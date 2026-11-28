import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/login", "/signup", "/privacy", "/terms", "/cookies", "/help", "/llms.txt"], disallow: ["/admin", "/org", "/yard", "/finance", "/buyer", "/producer", "/me", "/drive", "/audit", "/reports", "/map", "/certificate", "/account", "/auth", "/welcome", "/fleet"] }],
    sitemap: "https://matxchangeweb.vercel.app/sitemap.xml",
  };
}
