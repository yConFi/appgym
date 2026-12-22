import type { MetadataRoute } from "next";
import { palette } from "@/lib/palette";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Magnesia",
    short_name: "Magnesia",
    lang: "es",
    display: "standalone",
    start_url: "/",
    scope: "/",
    // One colour for both themes: the dark plum avoids a bright splash at night.
    background_color: palette.dark.bg,
    theme_color: palette.dark.bg,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
