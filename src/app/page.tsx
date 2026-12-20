import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import HomeDashboard from "./home-dashboard";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );

  // Temporary guest access for development and testing.
  const cookieStore = await cookies();
  if (cookieStore.get("ajuju_guest_access")?.value === "enabled") return <HomeDashboard />;

  // Keep the design preview usable before credentials are configured.
  if (!isSupabaseConfigured) return <HomeDashboard />;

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
