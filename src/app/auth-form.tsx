"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";
type AuthNotice = "confirmation" | "reset" | "reset-failed" | "deleted" | undefined;

export default function AuthForm({ mode, notice }: { mode: AuthMode; notice?: AuthNotice }) {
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
  const isSignup = mode === "signup";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    setNeedsConfirmation(false);

    try {
      const supabase = createClient();
      if (isSignup) {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
          },
        });
        if (authError) throw authError;
        if (!data.session) {
          setNeedsConfirmation(true);
          setMessage("Your account request is ready. Check your inbox for the confirmation email before logging in.");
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
          await supabase.auth.signOut();
          setNeedsConfirmation(true);
          setError("Please confirm your email address before logging in.");
          return;
        }
        router.replace("/");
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
      setMessage("If this address has an account awaiting confirmation, a fresh confirmation email is on its way.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not resend the confirmation email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card">
        <p className="kicker">YOUR PLAYGROUND AWAITS</p>
        <h1>{isSignup ? "Create your account." : "Welcome back."}</h1>
        <p className="auth-subtitle">{isSignup ? "Make an account so your profile, friends and game progress stay yours." : "Sign in to pick up where your next game begins."}</p>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required />
          {!isSignup && <div className="auth-inline-link"><Link href="/forgot-password">Forgot password?</Link></div>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}<span>→</span></button>
        </form>
        {needsConfirmation && <button className="auth-secondary" type="button" onClick={resendConfirmation} disabled={resending || !email.trim()}>{resending ? "Sending…" : "Resend confirmation email"}</button>}
        {/* A plain link on purpose: next/link preloads this route, which would turn every visitor into a guest. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="auth-secondary guest-access-link" href="/guest-access">Skip sign up for now →</a>
        <p className="auth-switch">{isSignup ? "Already have an account?" : "New to Ajuju?"} <Link href={isSignup ? "/login" : "/signup"}>{isSignup ? "Log in" : "Create an account"}</Link></p>
        <p className="auth-legal">By continuing, you agree to use Ajuju respectfully and keep your account details secure.</p>
      </section>
    </main>
  );
}
