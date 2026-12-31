"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/art";
import { SoundSwitches } from "@/components/ui/sound-button";
import TabScreen from "@/components/ui/tab-screen";
import { COUNTRY_OPTIONS } from "@/lib/content/country-options";
import { isAdmin } from "@/lib/admin";
import { usePlayer } from "@/lib/player";
import { POLICIES_READY } from "@/lib/site";
import { createClient } from "@/lib/supabase/client";

export default function MeScreen() {
  const router = useRouter();
  const { status, name, username, country, avatar, progress } = usePlayer();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const countryName = country && country !== "ZZ" ? COUNTRY_OPTIONS.find((item) => item.code === country)?.name : undefined;

  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (status === "member") isAdmin().then(setAdmin, () => undefined);
  }, [status]);

  async function logOut() {
    setBusy(true);
    setError("");
    try {
      // Only this device. By default Supabase would log them out everywhere.
      const { error: signOutError } = await createClient().auth.signOut({ scope: "local" });
      if (signOutError) throw signOutError;
      router.replace("/welcome");
      router.refresh();
    } catch {
      setError("We couldn't log you out. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <TabScreen className="me">
      <header className="me-top">
        <Link href="/profile/avatar" aria-label="Change my player"><Avatar id={avatar} size={164} className="ring" /></Link>
        {status === "loading"
          ? <div className="skeleton" style={{ width: 170, height: 40 }} />
          : <h1>{status === "guest" ? "Guest player" : name}</h1>}
        {status === "member" && <p>@{username}{countryName ? `, ${countryName}` : ""}</p>}
        {status === "guest" && <p>Your stickers are only saved on this phone.</p>}
      </header>
      <dl className="stats">
        <div><dt>games</dt><dd>{progress.games}</dd></div>
        <div><dt>wins</dt><dd>{progress.wins}</dd></div>
        <div><dt>stickers</dt><dd>{progress.stickers.length}</dd></div>
      </dl>
      {status === "guest" && (
        <div className="stack">
          <Link href="/signup" className="btn">Make an account</Link>
          <Link href="/login" className="btn soft">Log in</Link>
        </div>
      )}
      <nav className="me-links" aria-label="Your account">
        <Link href="/profile/avatar">Change my player</Link>
        <SoundSwitches />
        {status === "member" && <>
          <Link href="/profile/edit">Nickname and country<small>{name}</small></Link>
          <Link href="/reset-password">Change password</Link>
          {admin && <Link href="/admin">Admin</Link>}
          <button type="button" disabled={busy} onClick={logOut}>{busy ? "Logging out" : "Log out"}</button>
        </>}
        {POLICIES_READY && <><Link href="/privacy">Privacy policy</Link><Link href="/terms">Terms</Link></>}
      </nav>
      {error && <p className="error" role="alert">{error}</p>}
    </TabScreen>
  );
}
