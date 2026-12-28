import type { MetadataRoute } from "next";
import { POLICIES_READY, SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/welcome", ...(POLICIES_READY ? ["/privacy", "/terms"] : [])].map((path) => ({ url: `${SITE_URL}${path}` }));
}
