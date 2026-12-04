import type { NextConfig } from "next";
// Document uploads (logbooks, insurance, licences) go through server actions, so allow files up to 10 MB.
// htmlLimitedBots: always put <title>, description and canonical in <head>, so every SEO checker and crawler sees them.
const config: NextConfig = { reactStrictMode: true, poweredByHeader: false, htmlLimitedBots: /.*/,
  // Public status page: a mirror of samogera/matxchange_status (GitHub Pages), reading its live results from GitHub.
  async rewrites() { return [{ source: "/status", destination: "/status/index.html" }, { source: "/status/history", destination: "/status/history.html" }]; }, experimental: { serverActions: { bodySizeLimit: "10mb" } } };
export default config;
