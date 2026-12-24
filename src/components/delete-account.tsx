"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function DeleteAccount({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (typed !== username) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase.rpc("delete_my_account");
      if (deleteError) throw deleteError;
      // The account is gone, so only this browser's session needs clearing.
      await supabase.auth.signOut({ scope: "local" });
      window.location.replace("/login?account=deleted");
    } catch {
      setError("We couldn't delete your account. Please try again later.");
      setBusy(false);
    }
  }

  if (!open) {
    return <button type="button" className="danger-link" onClick={() => setOpen(true)}>Delete my account</button>;
  }

  return (
    <form className="auth-form danger-zone" onSubmit={deleteAccount}>
      <strong>Delete your account?</strong>
      <p>This removes your profile, friends and online history for good. It can&apos;t be undone.</p>
      <label htmlFor="confirm-username">Type {username} to confirm</label>
      <input id="confirm-username" autoComplete="off" autoCapitalize="none" value={typed} onChange={(event) => setTyped(event.target.value.trim())} required />
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="danger-actions">
        <button type="button" className="auth-secondary" onClick={() => { setOpen(false); setTyped(""); setError(""); }} disabled={busy}>Keep my account</button>
        <button type="submit" className="danger-button" disabled={busy || typed !== username}>{busy ? "Deleting…" : "Delete account"}</button>
      </div>
    </form>
  );
}
