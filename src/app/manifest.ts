import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ajuju",
    short_name: "Ajuju",
    description: "Quick games for you and your people.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#bdf25a",
    theme_color: "#bdf25a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
