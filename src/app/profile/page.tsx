import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import DeleteAccount from "@/components/delete-account";
import ProfileForm from "@/components/profile-form";
import { isSupabaseConfigured } from "@/lib/supabase/guard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  if (!isSupabaseConfigured()) redirect("/");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, username, country_code")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error("We couldn't load your profile. Please refresh and try again.");
  if (!profile?.username) redirect("/onboarding");

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card onboarding-card">
        <p className="kicker">YOUR PLAYER CARD</p>
        <h1>Your profile.</h1>
        <p className="auth-subtitle">Signed in as {user.email}</p>
        <ProfileForm
          mode="edit"
          initialDisplayName={profile.display_name ?? ""}
          initialUsername={profile.username}
          initialCountryCode={profile.country_code?.trim() || "ZZ"}
        />
        <p className="auth-switch"><Link href="/">Back to games</Link> · <Link href="/forgot-password">Change password</Link></p>
        <DeleteAccount username={profile.username} />
      </section>
    </main>
  );
}
