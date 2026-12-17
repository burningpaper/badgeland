import type { NextConfig } from "next";

// Cache Components is off on purpose: every Badgeworld page is personal,
// per-request data (cookies + a live database), so there is nothing to prerender.
const nextConfig: NextConfig = {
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
