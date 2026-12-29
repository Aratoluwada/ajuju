"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AccountSheet from "@/components/ui/account-sheet";
import { Sticker } from "@/components/ui/art";
import { getGameByRoomKey } from "@/lib/content/games";
import { usePlayer } from "@/lib/player";
import { formatOf, myTournaments, type TournamentCard } from "@/lib/tournaments";

const STATUS = { lobby: "Waiting to start", active: "On now", finished: "Finished", cancelled: "Cancelled" };

export default function MyTournaments() {
  const { status } = usePlayer();
  const [cards, setCards] = useState<TournamentCard[]>([]);
  const [needsAccount, setNeedsAccount] = useState(false);

  useEffect(() => {
    if (status !== "member") return;
    // The list is a shortcut. The page works without it.
    myTournaments().then(setCards, () => undefined);
  }, [status]);

  const make = <>
    <span><strong>Make a tournament</strong><small>Send one link to your group chat and find out who&apos;s best</small></span>
    <Sticker art="trophy" size={64} tilt={6} />
  </>;

  return (
    <div className="pack-list">
      {status === "guest"
        ? <button type="button" className="pack-card tournament-card" onClick={() => setNeedsAccount(true)}>{make}</button>
        : <Link href="/tournaments/new" className="pack-card tournament-card">{make}</Link>}
      {cards.slice(0, 3).map((card) => {
        const game = getGameByRoomKey(card.game);
        return (
          <Link key={card.code} href={`/t/${card.code}`} className={`pack-card ${game?.tone ?? "blue"}`}>
            <span><strong>{card.title}</strong><small>{STATUS[card.status]}. {formatOf(card.format).name}, {card.players} {card.players === 1 ? "player" : "players"}</small></span>
            <Sticker art={game?.sticker ?? "trophy"} size={56} tilt={-6} />
          </Link>
        );
      })}
      {needsAccount && <AccountSheet title="Make a free account to run a tournament" onClose={() => setNeedsAccount(false)} />}
    </div>
  );
}
