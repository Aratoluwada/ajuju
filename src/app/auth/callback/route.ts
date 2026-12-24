import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_NEXT = new Set(["/", "/onboarding", "/reset-password"]);

/**
 * Uses a relative Location so the browser stays on the public address.
 * Behind the hosting proxy, request.url can hold an internal address, and
 * redirecting to it would break email links.
 */
function redirectTo(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path } });
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requested = request.nextUrl.searchParams.get("next") ?? "";
  const next = ALLOWED_NEXT.has(requested) ? requested : "/onboarding";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return redirectTo(next);
  }

  return redirectTo(next === "/reset-password" ? "/login?error=reset" : "/login?error=confirmation");
}
