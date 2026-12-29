"use client";

import { useState } from "react";
import MyTournaments from "@/components/tournament/my-tournaments";
import Link from "next/link";
import AccountSheet from "@/components/ui/account-sheet";
import { Sticker } from "@/components/ui/art";
import TabScreen from "@/components/ui/tab-screen";
import { GAMES } from "@/lib/content/games";
import { cleanCode } from "@/lib/rooms";
import { useRoomEntry } from "@/lib/use-room-entry";

const TILTS = [-6, 4, 6, -4, 5, -6, 4, -5];

export default function FriendsScreen() {
  const room = useRoomEntry();
  const [code, setCode] = useState("");

  function join(event: React.FormEvent) {
    event.preventDefault();
    room.join(code);
  }

  return (
    <TabScreen>
      <h1 className="page-title">Play with friends</h1>
      <form className="code-card" onSubmit={join}>
        <label htmlFor="room-code">Got a code?</label>
        <div className="code-boxes">
          <input id="room-code" value={code} onChange={(event) => { setCode(cleanCode(event.target.value)); room.setError(""); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go" aria-describedby="room-code-error" />
          <div aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <span key={i} className={i === Math.min(code.length, 5) ? "next" : ""}>{code[i] ?? ""}</span>)}</div>
        </div>
        <p id="room-code-error" className="error" role="alert">{room.error}</p>
        <button type="submit" className="btn" disabled={room.busy !== null}>{room.busy === "join" ? "Joining" : "Join"}</button>
      </form>
      <h2 className="section-title">Play with a whole group</h2>
      <MyTournaments />
      <h2 className="section-title">Or start a room</h2>
      <p className="section-note">For 2 to 8 friends. Pick a game, then send the link.</p>
      <div className="start-grid">
        {GAMES.map((game, i) => (
          <button key={game.id} type="button" className={`start-tile ${game.tone}`} disabled={room.busy !== null} aria-busy={room.busy === game.roomKey} onClick={() => room.start(game.roomKey)}>
            <Sticker art={game.sticker} size={i < 2 ? 68 : 64} tilt={TILTS[i]} />
            <span>{room.busy === game.roomKey ? "Opening" : game.name}</span>
          </button>
        ))}
      </div>
      <Link href="/questions" className="pack-card pink"><span><strong>Your own questions</strong><small>Make a quiz and play it together</small></span><Sticker art="pack" size={60} tilt={6} /></Link>
      {room.needsAccount && <AccountSheet onClose={room.closeAccount} />}
    </TabScreen>
  );
}
