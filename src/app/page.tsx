import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import HomeDashboard from "./home-dashboard";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  // Keep the visual preview usable when Supabase environment variables are absent.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  ) {
    return <HomeDashboard />;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    throw new Error("We couldn't verify your session. Please refresh and try again.");
  }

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
    return <HomeDashboard />;
  }

  const cookieStore = await cookies();
  if (cookieStore.get("ajuju_guest_access")?.value === "enabled") {
    return <HomeDashboard />;
  }

  redirect("/login");
}
