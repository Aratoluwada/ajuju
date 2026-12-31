import { updateSession } from "@/lib/supabase/proxy";
import type { NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|flags/|brands/|words-5.txt|art/|icon.svg|icons/|apple-icon|.*opengraph-image|t/[^/]+/card|fonts/|sound/|manifest.webmanifest|robots.txt|sitemap.xml).*)",
  ],
};
