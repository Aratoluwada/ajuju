"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const COUNTRIES = [
  { code: "NG", name: "Nigeria" },
  { code: "GH", name: "Ghana" },
  { code: "KE", name: "Kenya" },
  { code: "ZA", name: "South Africa" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "IN", name: "India" },
  { code: "ZZ", name: "Other" },
];

type Props = {
  initialDisplayName: string;
  initialUsername: string;
  initialCountryCode: string;
};

export default function OnboardingForm({
  initialDisplayName,
  initialUsername,
  initialCountryCode,
}: Props) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState(initialUsername);
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
      setError("Display name must be between 2 and 40 characters.");
      return;
    }
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      setError("Please choose a valid country.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Please log in again.");

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({
          username: cleanUsername,
          display_name: cleanName,
          country_code: countryCode,
        })
        .eq("id", user.id)
        .select("id")
        .single();

      if (updateError) {
        if (updateError.code === "23505") {
          throw new Error("That username is already taken. Try another one.");
        }
        if (updateError.code === "23514") {
          throw new Error("That username or country value isn't valid. Please check it and try again.");
        }
        if (updateError.code === "PGRST116" || !data) {
          throw new Error("We couldn't find your player profile. Please log out and back in.");
        }
        throw updateError;
      }

      if (!data) throw new Error("Your profile wasn't saved. Please try again.");
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card onboarding-card">
        <p className="kicker">WELCOME TO THE PLAYGROUND</p>
        <h1>Make it yours.</h1>
        <p className="auth-subtitle">
          Set up your player profile. Your username is how friends can find and recognise you on Ajuju.
        </p>
        <form onSubmit={saveProfile} className="auth-form">
          <label htmlFor="display-name">Display name</label>
          <input
            id="display-name"
            autoComplete="nickname"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="What should we call you?"
            minLength={2}
            maxLength={40}
            required
          />

          <label htmlFor="username">Username</label>
          <div className="username-input">
            <span>@</span>
            <input
              id="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20))}
              placeholder="yourname"
              minLength={3}
              maxLength={20}
              pattern="[a-z0-9_]{3,20}"
              aria-describedby="username-hint"
              required
            />
          </div>
          <small className="auth-hint" id="username-hint">
            3–20 characters. Use lowercase letters, numbers or underscores. Usernames are public and unique.
          </small>

          <label htmlFor="country">Country</label>
          <select
            id="country"
            value={countryCode}
            onChange={(event) => setCountryCode(event.target.value)}
            required
          >
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>{country.name}</option>
            ))}
          </select>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={saving}>
            {saving ? "Saving your profile…" : "Continue to Ajuju"}<span>→</span>
          </button>
        </form>
        <p className="auth-legal">You can add a profile picture and more details later.</p>
      </section>
    </main>
  );
}
