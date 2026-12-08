import type { MetadataRoute } from "next";

const PUBLIC = ["/", "/login", "/signup", "/privacy", "/terms", "/cookies", "/refunds", "/status", "/help", "/waste-management-platform-kenya", "/open-source", "/impact", "/report-partners", "/api/open-data/", "/collectors", "/yards", "/recyclers", "/producers", "/counties", "/pricing", "/llms.txt"];
const PRIVATE = ["/admin", "/org", "/yard", "/finance", "/buyer", "/producer", "/me", "/drive", "/audit", "/reports", "/map", "/certificate", "/account", "/auth", "/welcome", "/fleet", "/company", "/money", "/profile", "/notifications", "/regulator", "/pay"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // AI search and answer engines: allowed on public pages so MatXchange can be found and cited.
      { userAgent: ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "Applebot-Extended", "Bingbot"], allow: PUBLIC, disallow: PRIVATE },
      { userAgent: "*", allow: PUBLIC, disallow: PRIVATE },
    ],
    sitemap: "https://matxchange.co.ke/sitemap.xml",
  };
}
