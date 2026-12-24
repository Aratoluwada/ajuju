"use client";

import Link from "next/link";
import { rememberRoom } from "@/lib/rooms";

/** Shown to guests and visitors, because rooms need an account. */
export default function RoomGate({ code, needsProfile }: { code?: string; needsProfile: boolean }) {
  const remember = () => { if (code) rememberRoom(code); };
  return (
    <div className="lobby-room lobby-message">
      <h1>{code ? "You've been invited to play." : "Play with your friends."}</h1>
      <p>
        {needsProfile
          ? "Choose a username first, so your friends know who you are."
          : "You need a free account to play with friends. You can still play every solo game as a guest."}
      </p>
      {code && <p>Room code: <strong>{code}</strong></p>}
      <div className="lobby-message-actions">
        {needsProfile
          ? <Link className="lobby-primary" href="/onboarding" onClick={remember}>Finish my profile</Link>
          : <>
            <Link className="lobby-primary" href="/signup" onClick={remember}>Create account</Link>
            <Link className="lobby-secondary" href="/login" onClick={remember}>Log in</Link>
          </>}
      </div>
    </div>
  );
}
