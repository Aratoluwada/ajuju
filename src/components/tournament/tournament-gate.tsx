"use client";

import Link from "next/link";
import { Sticker } from "@/components/ui/art";
import GameTop from "@/components/ui/game-top";
import { getGameByRoomKey } from "@/lib/content/games";
import { rememberRoom } from "@/lib/rooms";
import { formatOf, type TournamentCard } from "@/lib/tournaments";

/** Shown to people who tapped the link but haven't logged in yet. */
export default function TournamentGate({ card, needsProfile }: { card: TournamentCard; needsProfile: boolean }) {
  const remember = () => rememberRoom(card.code, true);
  const game = getGameByRoomKey(card.game);
  const over = card.status === "finished" || card.status === "cancelled";
  return (
    <main className="screen lime message-screen">
      <GameTop href="/" label="Back to games" />
      <Sticker art={game?.sticker ?? "trophy"} size={168} tilt={-6} />
      <h1>{card.title}</h1>
      <p>{over ? "This tournament is over. You can still make a player and start your own."
        : `${card.host ?? "A friend"} invited you. ${card.custom ? "It's their own quiz" : game?.name}, ${formatOf(card.format).card.toLowerCase()}.`}</p>
      {!over && <p>{needsProfile ? "Pick your player first, so everyone knows who you are." : "Make a free account to join. We'll bring you straight back here."}</p>}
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
