"use client";

import { useEffect, useState } from "react";
import { Avatar, Sticker } from "@/components/ui/art";
import GameTop, { TimeLeft } from "@/components/ui/game-top";
import { useGameMusic, useSoundWhen } from "@/lib/sound";
import type { GroupState, Match } from "@/lib/rooms";

export type BoardProps<State> = {
  match: Match<State>;
  me: string;
  /** How far this device's clock is ahead of the server, in milliseconds. */
  clockOffset: number;
  /** Resolves to false if the move wasn't accepted. */
  onMove: (move: Record<string, unknown>) => Promise<boolean>;
  onLeave: () => void;
};

export const nameIn = (match: Match<unknown>, id: string, me: string) => (id === me ? "You" : match.names[id] ?? "A player");
export const avatarIn = (match: Match<unknown>, id: string) => match.avatars?.[id] ?? 0;

export function Clock({ deadlineAt, clockOffset, total }: { deadlineAt: string | null; clockOffset: number; total: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  if (!deadlineAt) return null;
  const left = Math.min(total, Math.max(0, Math.ceil((new Date(deadlineAt).getTime() - (now - clockOffset)) / 1000)));
  return <TimeLeft seconds={left} urgentAt={Math.min(10, total / 3)} />;
}

/** Time since the match began, for games played alone. */
export function Elapsed({ deadlineAt, clockOffset, total }: { deadlineAt: string | null; clockOffset: number; total: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (!deadlineAt) return null;
  const used = Math.max(0, Math.floor(total - (new Date(deadlineAt).getTime() - (now - clockOffset)) / 1000));
  return <div className="time-left">{Math.floor(used / 60)}:{String(used % 60).padStart(2, "0")}</div>;
}

export function PlayTop({ onLeave, steps, children }: { onLeave: () => void; steps?: { total: number; current: number }; children?: React.ReactNode }) {
  useGameMusic();
  return <GameTop onClose={onLeave} label="Leave the match" steps={steps}>{children}</GameTop>;
}

/** Everyone's score while a match is on. */
export function Scores({ match, me, done, score }: {
  match: Match<GroupState>;
  me: string;
  /** Players who have finished this turn get a green ring. */
  done?: (id: string) => boolean;
  score?: (id: string) => string;
}) {
  const { players, left, scores } = match.state;
  const shown = crowded(players, me, (id) => scores[id] ?? 0);
  return (
    <ul className="scores">
      {shown.map((id) => {
        const gone = left.includes(id);
        const ready = !gone && done?.(id);
        return (
          <li key={id} className={`${id === me ? "is-me" : ""} ${gone ? "gone" : ""}`}>
            <Avatar id={avatarIn(match, id)} size={40} className={ready ? "done" : ""} label={ready ? "Done" : ""} />
            <span><strong>{nameIn(match, id, me)}</strong><small>{gone ? "Left" : score ? score(id) : scores[id] ?? 0}</small></span>
          </li>
        );
      })}
      {shown.length < players.length && <li className="more"><span><strong>{players.length} playing</strong><small>{done ? `${players.filter(done).length} done` : `${left.length} left`}</small></span></li>}
    </ul>
  );
}

/** With more than 8 players, only the leaders and you are shown. */
export function crowded(players: string[], me: string, score: (id: string) => number, most = 4) {
  if (players.length <= 8) return players;
  const leaders = players.filter((id) => id !== me).sort((a, b) => score(b) - score(a)).slice(0, most);
  return players.includes(me) ? [me, ...leaders] : leaders;
}

/** The final placings, shown when a match ends. */
export function Standings({ match, me, detail }: { match: Match<GroupState>; me: string; detail: (id: string, score: number) => string }) {
  const { standings, tied, reason, players, left } = match.state;
  if (!standings) return null;
  const mine = standings.find((row) => row.userId === me);
  const firsts = standings.filter((row) => row.place === 1);
  const winners = firsts.map((row) => nameIn(match, row.userId, me));
  const stayed = players.length - left.length;
  const few = winners.length <= 3;
  const title = tied ? "It's a draw!"
    : mine?.place === 1 ? (winners.length > 1 ? "You share the win!" : "You win!")
    : !few ? `${winners.length} players share the win!`
    : `${new Intl.ListFormat("en").format(winners)} ${winners.length > 1 ? "win" : "wins"}!`;
  const note = reason === "left" && stayed < 2 ? "Everyone else left the match." : reason === "timeout" ? "Time ran out." : null;
  return <>
    <Winner avatars={(tied ? [] : firsts).slice(0, 3).map((row) => avatarIn(match, row.userId))} title={title} note={note} />
    <ol className="standings">
      {standings.filter((row, i) => i < 10 || row.userId === me).map((row) => (
        <li key={row.userId} className={row.userId === me ? "is-me" : ""}>
          <b>{row.place}</b>
          <Avatar id={avatarIn(match, row.userId)} size={44} />
          <strong>{nameIn(match, row.userId, me)}</strong>
          <span>{row.left ? "Left" : detail(row.userId, row.score)}</span>
        </li>
      ))}
    </ol>
  </>;
}

/** The winner with a crown. Draws have nobody to crown. */
export function Winner({ avatars, title, note, quiet }: { avatars: number[]; title: string; note?: string | null; quiet?: boolean }) {
  useSoundWhen(!quiet && (title.startsWith("You") ? "win" : avatars.length ? "lose" : "draw"));
  return (
    <div className="winner" role="status">
      {avatars.length > 0 && (
        <div className="winner-faces">{avatars.map((avatar, i) => (
          <span key={i}><Avatar id={avatar} size={avatars.length > 1 ? 88 : 128} className="ring" /><Sticker art="crown" size={avatars.length > 1 ? 56 : 80} tilt={-4} /></span>
        ))}</div>
      )}
      <h1>{title}</h1>
      {note && <p>{note}</p>}
    </div>
  );
}
