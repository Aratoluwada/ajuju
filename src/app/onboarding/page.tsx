import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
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
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card onboarding-card">
        <p className="kicker">WELCOME TO THE PLAYGROUND</p>
        <h1>Make it yours.</h1>
        <p className="auth-subtitle">
          Set up your player profile. Your username is how friends will find and recognise you on Ajuju.
        </p>
        <ProfileForm
          mode="onboarding"
          initialDisplayName={initialDisplayName}
          initialUsername=""
          initialCountryCode={profile.country_code?.trim() || "NG"}
        />
        <p className="auth-legal">You can change these later from your profile.</p>
      </section>
    </main>
  );
}
