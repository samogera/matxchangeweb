import type { NextConfig } from "next";
// Document uploads (logbooks, insurance, licences) go through server actions, so allow files up to 10 MB.
// htmlLimitedBots: always put <title>, description and canonical in <head>, so every SEO checker and crawler sees them.
const config: NextConfig = { reactStrictMode: true, poweredByHeader: false, htmlLimitedBots: /.*/,
  // Public status page (static files in public/status, results from the samogera/matxchange_status repo).
  async rewrites() { return [{ source: "/status", destination: "/status/index.html" }]; }, experimental: { serverActions: { bodySizeLimit: "10mb" } } };
export default config;
