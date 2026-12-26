"use client";

import Link from "next/link";
import AccountSheet from "@/components/ui/account-sheet";
import { Avatar, Sticker } from "@/components/ui/art";
import GameTop from "@/components/ui/game-top";
import type { CatalogueGame } from "@/lib/content/games";
import { usePlayer } from "@/lib/player";
import { useRoomEntry } from "@/lib/use-room-entry";

/** A game's front page: what it is, and who to play it with. */
export default function GameCover({ game }: { game: CatalogueGame }) {
  const { avatar, progress } = usePlayer();
  const room = useRoomEntry();
  const best = progress.best[game.id];

  return (
    <main className={`screen cover ${game.tone}`}>
      <div className="cover-top">
        <GameTop href="/" label="Back to games" />
        <Sticker art={game.sticker} size={260} tilt={-6} />
      </div>
      <div className="cover-body">
        <h1>{game.name}</h1>
        <p>{game.how}</p>
        <div className="ways">
          {game.modes.map(({ mode, title, note }) => (
            <Link key={mode} href={`/play/${game.id}?mode=${mode}`} className="way">
              <span><strong>{title}</strong><small>{mode === "solo" && best !== undefined ? `Your best is ${best} out of 10` : note}</small></span>
              <Avatar id={avatar} size={62} />
            </Link>
          ))}
          <button type="button" className="way dark" disabled={room.busy !== null} onClick={() => room.start(game.roomKey)}>
            <span><strong>{room.busy ? "Making your room" : "With friends"}</strong><small>{game.players}</small></span>
            <span className="avatar-pile" aria-hidden="true"><Avatar id={1} size={54} /><Avatar id={6} size={54} /></span>
          </button>
        </div>
        {room.error && <p className="error" role="alert">{room.error}</p>}
      </div>
      {room.needsAccount && <AccountSheet onClose={room.closeAccount} />}
    </main>
  );
}
