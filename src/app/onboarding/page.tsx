"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function OnboardingPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [countryCode, setCountryCode] = useState("NG");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) {
          router.replace("/login");
          return;
        }
        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("display_name, username, country_code")
          .eq("id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (!active) return;
        setDisplayName(data?.display_name === "Player" ? "" : data?.display_name ?? "");
        setUsername(data?.username ?? "");
        setCountryCode(data?.country_code?.trim() || "NG");
        if (data?.username) router.replace("/");
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load your profile.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const cleanUsername = username.trim().toLowerCase();
    const cleanName = displayName.trim();
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setError("Username must be 3–20 characters using letters, numbers or underscores.");
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 40) {
      setError("Your display name must be between 2 and 40 characters.");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("Your session has expired. Please log in again.");
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          username: cleanUsername,
          display_name: cleanName,
          country_code: countryCode,
        })
        .eq("id", user.id);
      if (updateError) {
        if (updateError.code === "23505") throw new Error("That username is already taken. Try another one.");
        throw updateError;
      }
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="auth-page"><p className="auth-loading">Getting your profile ready…</p></main>;

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card onboarding-card">
        <p className="kicker">ONE LAST THING</p>
        <h1>Make it yours.</h1>
        <p className="auth-subtitle">Choose how people will recognise you around Ajuju. You can update these details later.</p>
        <form onSubmit={saveProfile} className="auth-form">
          <label htmlFor="display-name">Display name</label>
          <input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" maxLength={40} required />
          <label htmlFor="username">Username</label>
          <div className="username-input"><span>@</span><input id="username" value={username} onChange={(event) => setUsername(event.target.value.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20))} placeholder="yourname" minLength={3} maxLength={20} required /></div>
          <small className="auth-hint">3–20 letters, numbers or underscores. Usernames are public.</small>
          <label htmlFor="country">Country</label>
          <select id="country" value={countryCode} onChange={(event) => setCountryCode(event.target.value)}>
            <option value="NG">Nigeria</option>
            <option value="GH">Ghana</option>
            <option value="KE">Kenya</option>
            <option value="ZA">South Africa</option>
            <option value="GB">United Kingdom</option>
            <option value="US">United States</option>
            <option value="OTHER">Other</option>
          </select>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={saving}>{saving ? "Saving profile…" : "Continue to Ajuju"}<span>→</span></button>
        </form>
      </section>
    </main>
  );
}
