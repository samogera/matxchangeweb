import type { NextConfig } from "next";
// Document uploads (logbooks, insurance, licences) go through server actions, so allow files up to 10 MB.
// htmlLimitedBots: always put <title>, description and canonical in <head>, so every SEO checker and crawler sees them.
const config: NextConfig = { reactStrictMode: true, poweredByHeader: false, htmlLimitedBots: /.*/,
  // The status page lives on GitHub Pages so it keeps working when this site is down.
  async redirects() { return [{ source: "/status", destination: "https://samogera.github.io/matxchange_status/", permanent: false }, { source: "/status/:path*", destination: "https://samogera.github.io/matxchange_status/", permanent: false }]; }, experimental: { serverActions: { bodySizeLimit: "10mb" } } };
export default config;
