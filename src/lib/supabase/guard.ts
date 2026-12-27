import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "./server";

export const GUEST_COOKIE = "ajuju_guest_access";

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Who is logged in, or null.
 *
 * Everything on the server must decide this the same way: here and in
 * `src/lib/supabase/proxy.ts`, with getClaims. When one place used getUser, a
 * login that had been ended elsewhere counted in one and not in the other, and
 * people were sent round in circles.
 */
export async function getLogin(supabase: Supabase): Promise<{ id: string; email: string } | null> {
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  return typeof claims?.sub === "string" ? { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" } : null;
}

/** For pages that need an account, such as rooms, but want to explain why. */
export async function getPlayerState(): Promise<"ready" | "needs-profile" | "signed-out"> {
  if (!isSupabaseConfigured()) return "signed-out";

  const supabase = await createClient();
  const login = await getLogin(supabase);
  if (!login) return "signed-out";

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", login.id)
    .maybeSingle();
  if (error) throw new Error("We couldn't load your player profile. Please refresh and try again.");
  // The account has been deleted. The login page clears what's left of it.
  if (!profile) return "signed-out";
  return profile.username ? "ready" : "needs-profile";
}

/**
 * Lets onboarded players and guests through and redirects everyone else.
 *
 * Pages call this themselves so that `src/proxy.ts`, which also refreshes
 * sessions, is never the only thing protecting them.
 */
export async function requirePlayerOrGuest() {
  // Keep the visual preview usable when Supabase is not configured.
  if (!isSupabaseConfigured()) return;

  const state = await getPlayerState();
  if (state === "ready") return;
  if (state === "needs-profile") redirect("/onboarding");

  const cookieStore = await cookies();
  if (cookieStore.get(GUEST_COOKIE)?.value === "enabled") return;

  redirect("/welcome");
}
