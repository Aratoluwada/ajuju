"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AvatarPicker from "@/components/ui/avatar-picker";
import { COUNTRY_OPTIONS } from "@/lib/content/country-options";
import { loadPlayer, setAvatar, usePlayer } from "@/lib/player";
import { pathAfterLogin } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/client";

type Props = {
  mode: "onboarding" | "edit";
  initialDisplayName: string;
  initialUsername: string;
  initialCountryCode: string;
  initialOnLeaderboard?: boolean;
};

export default function ProfileForm({ mode, initialDisplayName, initialUsername, initialCountryCode, initialOnLeaderboard = true }: Props) {
  const router = useRouter();
  const { avatar } = usePlayer();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState(initialUsername);
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const [onLeaderboard, setOnLeaderboard] = useState(initialOnLeaderboard);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaved(false);

    const cleanUsername = username.trim().toLowerCase();
    const cleanName = displayName.trim();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      setError("Username must be 3–20 characters using letters, numbers or underscores.");
      return;
    }
    if (cleanName.length < 2 || cleanName.length > 40) {
      setError("Nickname must be between 2 and 40 characters.");
      return;
    }
    if (!COUNTRY_OPTIONS.some((country) => country.code === countryCode)) {
      setError("Please choose a country.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your session has expired. Please log in again.");

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({ username: cleanUsername, display_name: cleanName, country_code: countryCode, avatar, leaderboard_visible: onLeaderboard })
        .eq("id", user.id)
        .select("id")
        .single();

      if (updateError) {
        if (updateError.code === "23505") throw new Error("That username is already taken. Try another one.");
        if (updateError.code === "23514") throw new Error("That username or country isn't valid. Please check it and try again.");
        if (updateError.code === "PGRST116") throw new Error("We couldn't find your player profile. Please log out and back in.");
        throw new Error("Could not save your profile. Please try again.");
      }
      if (!data) throw new Error("Your profile wasn't saved. Please try again.");

      await loadPlayer();
      if (mode === "onboarding") router.replace(pathAfterLogin());
      else {
        setDisplayName(cleanName);
        setSaved(true);
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={saveProfile} className="form">
      {mode === "onboarding" && <AvatarPicker value={avatar} onChange={setAvatar} />}
      <label htmlFor="display-name">Nickname</label>
      <input
        id="display-name"
        autoComplete="nickname"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        placeholder="What should we call you?"
        aria-describedby="display-name-hint"
        minLength={2}
        maxLength={40}
        required
      />
      <small id="display-name-hint">Use a nickname, not your full name.</small>

      <label htmlFor="username">Username</label>
      <div className="username-input">
        <span>@</span>
        <input
          id="username"
          autoComplete="username"
          autoCapitalize="none"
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
      <small id="username-hint">3 to 20 letters, numbers or underscores. Nobody else can have the same one.</small>

      <label htmlFor="country">Country</label>
      <select id="country" value={countryCode} onChange={(event) => setCountryCode(event.target.value)} required>
        {COUNTRY_OPTIONS.map((country) => (
          <option key={country.code} value={country.code}>{country.name}</option>
        ))}
      </select>
      {mode === "edit" && (
        <label className="switch"><input type="checkbox" checked={onLeaderboard} onChange={(event) => setOnLeaderboard(event.target.checked)} /><span>Show my nickname on leaderboards</span></label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {saved && <p className="notice" role="status">Saved.</p>}
      <button className="btn" type="submit" disabled={saving}>{saving ? "Saving" : mode === "onboarding" ? "Continue" : "Save changes"}</button>
    </form>
  );
}
