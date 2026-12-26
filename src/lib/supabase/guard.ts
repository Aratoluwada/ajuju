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

/**
 * Lets onboarded players and guests through and redirects everyone else.
 *
 * Pages call this themselves so that `src/proxy.ts`, which also refreshes
 * sessions, is never the only thing protecting them.
 */
export async function requirePlayerOrGuest() {
  // Keep the visual preview usable when Supabase is not configured.
  if (!isSupabaseConfigured()) return;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      throw new Error("We couldn't load your player profile. Please refresh and try again.");
    }
    if (!profile?.username) redirect("/onboarding");
    return;
  }

  // Supabase reports "no session" as an error, so signed-out visitors and
  // guests always arrive here with authError set. Log only unexpected errors.
  if (authError && authError.name !== "AuthSessionMissingError") {
    console.warn("Could not verify a player session:", authError.message);
  }

  const cookieStore = await cookies();
  if (cookieStore.get(GUEST_COOKIE)?.value === "enabled") return;

  redirect("/welcome");
}

/** For pages that need an account, such as rooms, but want to explain why. */
export async function getPlayerState(): Promise<"ready" | "needs-profile" | "signed-out"> {
  if (!isSupabaseConfigured()) return "signed-out";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "signed-out";

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("We couldn't load your player profile. Please refresh and try again.");
  return profile?.username ? "ready" : "needs-profile";
}
