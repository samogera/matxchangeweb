import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://matxchange.co.ke";
  const now = new Date("2026-11-29");
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/report-partners`, lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/impact`, lastModified: new Date("2026-12-08"), changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/open-source`, lastModified: new Date("2026-12-08"), changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/waste-management-platform-kenya`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/collectors`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/yards`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/recyclers`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/producers`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/counties`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/signup`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/help/roles`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/status`, lastModified: now, changeFrequency: "daily", priority: 0.2 },
    { url: `${base}/refunds`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/cookies`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
