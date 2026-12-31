"use client";

import Link from "next/link";
import DailyCard from "@/components/daily-card";
import { Avatar, Sticker } from "@/components/ui/art";
import SoundButton from "@/components/ui/sound-button";
import TabScreen from "@/components/ui/tab-screen";
import { GAMES } from "@/lib/content/games";
import { usePlayer } from "@/lib/player";

const TILTS = [-6, 5, -4, 6, 5, -5, -8, 4];

export default function HomeScreen() {
  const { avatar, name } = usePlayer();
  return (
    <TabScreen>
      <header className="home-top">
        <Link href="/profile" aria-label="Your profile"><Avatar id={avatar} size={52} /></Link>
        <h1>Hi{name ? `, ${name.split(" ")[0]}` : ""}!</h1>
        <Link href="/friends" className="pill-button" aria-label="Join with a code">Join</Link>
        <SoundButton />
      </header>
      <DailyCard />
      <Link href="/friends" className="friends-card">
        <span><strong>Play with friends</strong><small>For 2 to 8 players</small></span>
        <span className="avatar-pile" aria-hidden="true"><Avatar id={1} size={54} /><Avatar id={5} size={54} /></span>
      </Link>
      <div className="home-pair">
        <Link href="/leaderboard" className="yellow"><strong>Leaderboard</strong><Sticker art="trophy" size={48} tilt={6} /></Link>
        <Link href="/questions" className="pink"><strong>Your questions</strong><Sticker art="pack" size={48} tilt={-5} /></Link>
      </div>
      <h2 className="section-title">Pick a game</h2>
      <div className="game-grid">
        {GAMES.map((game, i) => (
          <Link key={game.id} href={`/play/${game.id}`} className={`game-tile ${game.tone}`}>
            <strong>{game.name}</strong>
            <Sticker art={game.sticker} size={100} tilt={TILTS[i]} />
          </Link>
        ))}
      </div>
    </TabScreen>
  );
}
