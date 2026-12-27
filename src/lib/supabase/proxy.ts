import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "./env";

export async function updateSession(request: NextRequest) {
  // Keep the visual preview usable when Supabase credentials are not configured.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  ) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const { url, anonKey } = getSupabasePublicEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Refresh and verify the cookie-backed session on the server.
  const { data: authData } = await supabase.auth.getClaims();

  const pathname = request.nextUrl.pathname;
  const isProtectedGameRoute =
    pathname === "/play" || pathname.startsWith("/play/");
  // Lobby and room pages decide for themselves, so they can explain why an
  // account is needed and remember the invited room.
  const isAuthRoute = ["/welcome", "/login", "/signup"].includes(pathname);

  let userId =
    typeof authData?.claims?.sub === "string" ? authData.claims.sub : null;
  let redirectPath: string | undefined;

  if (userId && (isProtectedGameRoute || isAuthRoute)) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle();

    if (!profileError && !profile) {
      // The account has been deleted, so clear what's left of the login here.
      await supabase.auth.signOut({ scope: "local" });
      userId = null;
    } else if (profileError || !profile?.username) {
      redirectPath = "/onboarding";
    } else if (isAuthRoute) {
      redirectPath = "/";
    }
  }

  if (
    !userId &&
    isProtectedGameRoute &&
    request.cookies.get("ajuju_guest_access")?.value !== "enabled"
  ) {
    redirectPath = "/welcome";
  }

  // The home page checks its own profile because it also supports guest access.
  if (pathname === "/") return response;
  if (!redirectPath) return response;

  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = redirectPath;
  redirectUrl.search = "";
  const redirectResponse = NextResponse.redirect(redirectUrl);

  // Preserve refreshed auth cookies and cache headers on redirects.
  for (const cookie of response.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = response.headers.get(header);
    if (value) redirectResponse.headers.set(header, value);
  }

  return redirectResponse;
}
