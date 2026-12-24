"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Those passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError?.name === "AuthSessionMissingError") {
        throw new Error("This page only works from a reset link. Please request a new one from the log in page.");
      }
      if (updateError) throw updateError;
      setSuccess(true);
      await createClient().auth.signOut();
      window.setTimeout(() => {
        router.replace("/login?reset=success");
        router.refresh();
      }, 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your password. Request a fresh reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card">
        <p className="kicker">SECURE YOUR ACCOUNT</p>
        <h1>Choose a new password.</h1>
        <p className="auth-subtitle">Use at least 8 characters. You’ll be able to log in with it right away.</p>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="password">New password</label>
          <input id="password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <label htmlFor="confirm-password">Confirm new password</label>
          <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          {error && <p className="auth-error" role="alert">{error}</p>}
          {success && <p className="auth-success" role="status">Password updated. Taking you to login…</p>}
          <button className="auth-submit" type="submit" disabled={busy || success}>{busy ? "Updating…" : "Update password"}<span>→</span></button>
        </form>
        <p className="auth-switch"><Link href="/login">Back to log in</Link></p>
      </section>
    </main>
  );
}
