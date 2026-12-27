"use client";

import GameTop from "@/components/ui/game-top";
import LevelPicker from "@/components/ui/level-picker";
import type { CatalogueGame } from "@/lib/content/games";
import { rememberLevel, type Level } from "@/lib/games/levels";

type Props = {
  game: CatalogueGame;
  title: string;
  level: Level;
  onLevel: (level: Level) => void;
  note: string;
  busy: boolean;
  error: string;
  onStart: () => void;
  /** Offered when the server can't be reached, so there is always a way to play. */
  onPractise?: () => void;
  children?: React.ReactNode;
  /** More choices, shown just above the level. */
  extra?: React.ReactNode;
};

/** Choosing a level, and sometimes a topic, before playing alone. */
export default function SoloSetup({ game, title, level, onLevel, note, busy, error, onStart, onPractise, children, extra }: Props) {
  return (
    <main className={`screen ${game.tone}`}>
      <GameTop href={`/play/${game.id}`} />
      <h1 className="big-title">{title}</h1>
      {children}
      <div className="setup-end">
        {extra}
        <LevelPicker value={level} onChange={onLevel} note={note} />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="btn" disabled={busy} onClick={() => { rememberLevel(level); onStart(); }}>{busy ? "Getting ready" : "Start playing"}</button>
        {error && onPractise && <button type="button" className="btn soft" onClick={onPractise}>Play without points</button>}
      </div>
    </main>
  );
}
