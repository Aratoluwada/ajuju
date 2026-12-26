"use client";

import { useState } from "react";
import FormTop from "@/components/ui/form-top";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const { error: resetError } = await createClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (resetError) throw resetError;
      setMessage("If an account exists for that email, a password reset link will arrive shortly.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request a password reset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <FormTop href="/login" />
      <h1 className="big-title">Forgot your password?</h1>
      <p className="section-note">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <form onSubmit={submit} className="form">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required />
        {error && <p className="error" role="alert">{error}</p>}
        {message && <p className="notice" role="status">{message}</p>}
        <button className="btn" type="submit" disabled={busy}>{busy ? "Sending" : "Send the link"}</button>
      </form>
    </main>
  );
}
