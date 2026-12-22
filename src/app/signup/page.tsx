import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/app/auth-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle();
    redirect(profile?.username ? "/" : "/onboarding");
  }

  return <AuthForm mode="signup" />;
}
