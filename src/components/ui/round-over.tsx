"use client";

import { usePlayer } from "@/lib/player";
import { useSoundWhen } from "@/lib/sound";
import { Avatar, Sticker } from "./art";
import NewStickers from "./new-stickers";

const PIECES = [
  [10, 20, 30, "b"], [84, 17, -40, "w"], [22, 40, 60, "w"], [90, 43, 20, "b"], [6, 62, -30, "p"], [88, 69, 50, "w"],
  [15, 84, 10, "b"], [77, 23, 75, "p"], [46, 12, 15, "w"], [30, 19, -20, "p"], [66, 12, 45, "b"], [93, 86, -10, "p"],
] as const;

type Props = {
  title: string;
  note?: string;
  /** Adds the crown and confetti. */
  celebrate: boolean;
  /** The game's sticker. */
  art: string;
  earned: string[];
  /** Leaderboard points, or a note about them. */
  points?: React.ReactNode;
  children: React.ReactNode;
};

export default function RoundOver({ title, note, celebrate, art, earned, points, children }: Props) {
  const { avatar } = usePlayer();
  useSoundWhen(celebrate ? "win" : "done");
  return (
    <main className="screen lime round-over">
      <div className="podium">
        {celebrate && PIECES.map(([left, top, turn, colour], i) => (
          <i key={i} className={`confetti ${colour}`} style={{ left: `${left}%`, top: `${top}%`, rotate: `${turn}deg` }} />
        ))}
        <div className="podium-player">
          <Avatar id={avatar} size={184} className="ring" />
          {celebrate && <Sticker art="crown" size={112} tilt={-4} className="podium-crown" />}
          <Sticker art={art} size={104} tilt={10} className="podium-game" />
        </div>
      </div>
      <div className="round-over-text" role="status">
        <h1>{title}</h1>
        {note && <p>{note}</p>}
      </div>
      {points}
      <NewStickers ids={earned} />
      <div className="stack">{children}</div>
    </main>
  );
}
