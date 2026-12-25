import type { NextConfig } from "next";

const config: NextConfig = {
  // Native module: load it from node_modules instead of bundling it.
  serverExternalPackages: ["better-sqlite3"],
  // Do not generate an AGENTS.md file in development.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
