import type { Metadata } from "next";
import AuthForm from "@/app/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const params = await searchParams;
  const notice = params.error === "confirmation" ? "confirmation" : params.reset === "success" ? "reset" : undefined;

  return <AuthForm mode="signup" notice={notice} />;
}
