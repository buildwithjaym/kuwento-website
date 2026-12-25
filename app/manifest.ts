import type { MetadataRoute } from "next";

const ICON_192 = {
  src: "/icons/icon-192.png",
  sizes: "192x192",
  type: "image/png",
} as const;

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KWENTO - Every place has a story.",
    short_name: "KWENTO",
    description:
      "Anonymous, location-based Filipino storytelling. Read kwentos from across the Philippines - even offline.",
    lang: "en-PH",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    background_color: "#0b0b0d",
    theme_color: "#0b0b0d",
    categories: ["books", "lifestyle", "travel"],
    icons: [
      ICON_192,
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Saved kwentos",
        short_name: "Saved",
        description: "Read the kwentos you saved for offline reading.",
        url: "/saved",
        icons: [{ ...ICON_192, purpose: "any" }],
      },
      {
        name: "Random kwento",
        short_name: "Random",
        description: "Get surprised by a random Filipino kwento.",
        url: "/random",
        icons: [{ ...ICON_192, purpose: "any" }],
      },
      {
        name: "Share your kwento",
        short_name: "Share",
        description: "Write and share your own kwento.",
        url: "/share",
        icons: [{ ...ICON_192, purpose: "any" }],
      },
    ],
  };
}
