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
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
