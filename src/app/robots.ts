import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/login", "/signup"], disallow: ["/admin", "/org", "/yard", "/fleet", "/finance", "/buyer", "/producer", "/me", "/drive", "/audit", "/reports", "/map", "/certificate", "/account", "/auth"] }],
    sitemap: "https://matxchangeweb.vercel.app/sitemap.xml",
  };
}
