import { NextResponse, type NextRequest } from "next/server";

// Temporary frontend-preview mode: keep server-side Supabase requests out
// of the page-loading path while the deployment issue is investigated.
export function proxy(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
