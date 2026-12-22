import { redirect } from "next/navigation";
import HomeDashboard from "./home-dashboard";

export default async function HomePage() {
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );

  // Keep the design preview usable before credentials are configured.
  if (!isSupabaseConfigured) return <HomeDashboard />;

  // The proxy validates signed-in users and the temporary guest cookie.
  // This page keeps the same checks as a safe fallback for direct rendering.
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  if (cookieStore.get("ajuju_guest_access")?.value === "enabled") return <HomeDashboard />;

  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile?.username) redirect("/onboarding");

  return <HomeDashboard />;
}
