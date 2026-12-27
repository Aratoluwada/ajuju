import { redirect } from "next/navigation";
import { getLogin } from "@/lib/supabase/guard";
import { createClient } from "@/lib/supabase/server";
import ProfileForm from "@/components/profile-form";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const login = await getLogin(supabase);
  if (!login) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("display_name, username, country_code")
    .eq("id", login.id)
    .maybeSingle();

  if (profileError) {
    throw new Error("We couldn't load your profile. Please refresh and try again.");
  }

  // Every account gets a profile when it's created, so this one has been deleted.
  // The login page clears what's left of it.
  if (!profile) redirect("/login");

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
