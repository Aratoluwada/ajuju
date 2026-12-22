import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthForm from "@/app/auth-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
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

  const params = await searchParams;
  const notice = params.error === "confirmation" ? "confirmation" : params.reset === "success" ? "reset" : undefined;
  return <AuthForm mode="login" notice={notice} />;
}
