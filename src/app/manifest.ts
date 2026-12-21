/**
 * The web app manifest: what Android (and desktop Chrome) use when Badgeworld
 * is added to a home screen. iOS ignores most of this and reads apple-icon.png
 * plus the appleWebApp metadata in layout.tsx instead. Icons are rendered from
 * src/app/icon.svg by `npm run icons`; the badge sits well inside the central
 * safe circle, so the same 512px image also works as a maskable icon.
 */
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Badgeworld",
    short_name: "Badgeworld",
    description: "Collect badges, level up and unlock rewards.",
    start_url: "/",
    display: "standalone",
    background_color: "#141A44",
    theme_color: "#141A44",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
