import type { Metadata } from "next";
import { redirect } from "next/navigation";
import DeleteAccount from "@/components/delete-account";
import ProfileForm from "@/components/profile-form";
import FormTop from "@/components/ui/form-top";
import { getLogin, isSupabaseConfigured } from "@/lib/supabase/guard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nickname and country" };
export const dynamic = "force-dynamic";

export default async function EditProfilePage() {
  if (!isSupabaseConfigured()) redirect("/");

  const supabase = await createClient();
  const login = await getLogin(supabase);
  if (!login) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, username, country_code, leaderboard_visible")
    .eq("id", login.id)
    .maybeSingle();

  if (error) throw new Error("We couldn't load your profile. Please refresh and try again.");
  if (!profile) redirect("/login");
  if (!profile.username) redirect("/onboarding");

  return (
    <main className="screen">
      <FormTop href="/profile" />
      <h1 className="big-title">Nickname and country</h1>
      <p className="section-note">Logged in as {login.email}</p>
      <ProfileForm
        mode="edit"
        initialDisplayName={profile.display_name ?? ""}
        initialUsername={profile.username}
        initialCountryCode={profile.country_code?.trim() || "ZZ"}
        initialOnLeaderboard={profile.leaderboard_visible}
      />
      <DeleteAccount username={profile.username} />
    </main>
  );
}
