import type { Metadata } from "next";
import AuthForm from "@/app/auth-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string; account?: string }>;
}) {
  const params = await searchParams;
  const notice =
    params.error === "confirmation" ? "confirmation"
    : params.error === "reset" ? "reset-failed"
    : params.reset === "success" ? "reset"
    : params.account === "deleted" ? "deleted"
    : undefined;
  return <AuthForm mode="login" notice={notice} />;
}
