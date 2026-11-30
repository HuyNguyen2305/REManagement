import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // hide the Next.js "N" badge
  agentRules: false, // stop `next dev` writing AGENTS.md
};

export default nextConfig;
