"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AgeGroup } from "@/components/age-gate";
import FormTop from "@/components/ui/form-top";
import { pathAfterLogin } from "@/lib/rooms";
import { POLICIES_READY, POLICIES_UPDATED } from "@/lib/site";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";
type AuthNotice = "confirmation" | "reset" | "reset-failed" | "deleted" | undefined;

export default function AuthForm({ mode, notice, ageGroup }: { mode: AuthMode; notice?: AuthNotice; ageGroup?: AgeGroup }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [message, setMessage] = useState(
    notice === "reset" ? "Your password has been updated. Log in with your new password."
      : notice === "deleted" ? "Your account has been deleted."
      : "",
  );
  const [error, setError] = useState(
    notice === "confirmation"
      ? "We couldn't log you in from that link. If you opened it in a different browser, your email may already be confirmed, so try logging in. If not, enter your email and request a new link."
      : notice === "reset-failed"
        ? "That reset link didn't work. Open it in the same browser where you asked for it, or choose Forgot password to get a new one."
        : "",
  );
  const [needsConfirmation, setNeedsConfirmation] = useState(notice === "confirmation");
  const [hasAccount, setHasAccount] = useState(false);
  const isSignup = mode === "signup";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    setNeedsConfirmation(false);
    setHasAccount(false);

    try {
      const supabase = createClient();
      if (isSignup) {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
            // A record of what they told us. The birthday itself is never sent.
            data: { age_group: ageGroup, ...(ageGroup === "13-17" && { guardian_agreed: true }), ...(POLICIES_READY && { agreed_to: POLICIES_UPDATED }) },
          },
        });
        if (authError) throw authError;
        // Supabase answers as if it worked when the email already has a confirmed
        // account, but sends nothing. An empty list of identities gives it away.
        if (data.user?.identities?.length === 0) {
          setHasAccount(true);
          return;
        }
        if (!data.session) {
          setNeedsConfirmation(true);
          setMessage("Nearly there. Open the link we've emailed you, then log in.");
        } else {
          router.replace("/onboarding");
          router.refresh();
        }
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (authError) throw authError;
        if (!data.user.email_confirmed_at) {
          await supabase.auth.signOut({ scope: "local" });
          setNeedsConfirmation(true);
          setError("Please confirm your email address before logging in.");
          return;
        }
        router.replace(pathAfterLogin());
        router.refresh();
      }
    } catch (cause) {
      const authMessage = cause instanceof Error ? cause.message : "Something went wrong. Please try again.";
      if (!isSignup && /email not confirmed/i.test(authMessage)) setNeedsConfirmation(true);
      setError(authMessage);
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    setResending(true);
    setError("");
    setMessage("");
    try {
      const { error: resendError } = await createClient().auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding` },
      });
      if (resendError) throw resendError;
      setMessage("If this account still needs confirming, a new email is on its way. Check your spam folder too. If nothing comes, it may already be confirmed, so try logging in.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not resend the confirmation email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="screen">
      <FormTop href="/welcome" />
      <h1 className="big-title">{isSignup ? "Make your account" : "Welcome back"}</h1>
      <p className="section-note">{isSignup ? "Your stickers, wins and rooms stay yours on any phone." : "Log in to pick up where you stopped."}</p>
      <form onSubmit={submit} className="form">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required />
        {!isSignup && <Link href="/forgot-password" className="text-button">Forgot password?</Link>}
        {error && <p className="error" role="alert">{error}</p>}
        {hasAccount && <p className="notice" role="alert">This email already has an account, so there&apos;s nothing to confirm. <Link href="/login" className="text-link">Log in</Link> or <Link href="/forgot-password" className="text-link">choose a new password</Link>.</p>}
        {message && <p className="notice" role="status">{message}</p>}
        {isSignup && POLICIES_READY && <small>By continuing, you agree to our <Link href="/terms" className="text-link">terms</Link> and <Link href="/privacy" className="text-link">privacy policy</Link>.</small>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "One moment" : isSignup ? "Continue" : "Log in"}</button>
      </form>
      {needsConfirmation && <button className="btn soft" type="button" onClick={resendConfirmation} disabled={resending || !email.trim()}>{resending ? "Sending" : "Send the email again"}</button>}
      <p className="form-switch">{isSignup ? "Already have an account?" : "New here?"} <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "Log in" : "Make your player"}</Link></p>
    </main>
  );
}
