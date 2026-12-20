import { redirect } from "next/navigation";
import HomeDashboard from "./home-dashboard";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  );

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
