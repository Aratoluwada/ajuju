import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileForm from "@/components/profile-form";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name, username, country_code")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("We couldn't load your profile. Please refresh and try again.");
  }

  // A profile row is created by the database trigger when the auth user is created.
  // If this is missing, fail clearly rather than silently pretending the profile saved.
  if (!profile) {
    throw new Error("Your player profile hasn't been created yet. Please contact support.");
  }

  if (profile.username) redirect("/");

  const initialDisplayName =
    profile.display_name?.startsWith("Player-") ? "" : profile.display_name ?? "";

  return (
    <main className="screen">
      <h1 className="big-title">Pick your player</h1>
      <ProfileForm
        mode="onboarding"
        initialDisplayName={initialDisplayName}
        initialUsername=""
        initialCountryCode={profile.country_code?.trim() || "NG"}
      />
    </main>
  );
}
