"use client";

import Link from "next/link";
import { Sticker } from "@/components/ui/art";
import GameTop from "@/components/ui/game-top";
import { rememberRoom } from "@/lib/rooms";

/** Shown to guests and visitors, because rooms need an account. */
export default function RoomGate({ code, needsProfile }: { code: string; needsProfile: boolean }) {
  const remember = () => rememberRoom(code);
  return (
    <main className="screen lime message-screen">
      <GameTop href="/" label="Back to games" />
      <Sticker art="drum" size={176} tilt={-6} />
      <h1>You&apos;ve been invited to play</h1>
      <p>{needsProfile ? "Pick your player first, so your friends know who you are." : "Make a free account to join your friends. We'll bring you straight back here."}</p>
      <p>Room code <strong className="code-chip">{code}</strong></p>
      <div className="stack">
        {needsProfile
          ? <Link className="btn" href="/onboarding" onClick={remember}>Pick my player</Link>
          : <>
            <Link className="btn" href="/signup" onClick={remember}>Make my player</Link>
            <Link className="btn soft" href="/login" onClick={remember}>Log in</Link>
          </>}
      </div>
    </main>
  );
}
