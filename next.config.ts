import type { NextConfig } from "next";
// Document uploads (logbooks, insurance, licences) go through server actions, so allow files up to 10 MB.
const config: NextConfig = { reactStrictMode: true, experimental: { serverActions: { bodySizeLimit: "10mb" } } };
export default config;
