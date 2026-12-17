import type { NextConfig } from "next";

// Cache Components is off on purpose: every Badgeworld page is personal,
// per-request data (cookies + a live database), so there is nothing to prerender.
const nextConfig: NextConfig = {
  // PGlite (local dev only) finds its WebAssembly next to its own files, which
  // breaks if it is bundled — so load it with plain Node require instead.
  serverExternalPackages: ["@electric-sql/pglite"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
