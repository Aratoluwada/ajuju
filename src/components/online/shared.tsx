"use client";

import { useEffect, useState } from "react";
import type { GroupState, Match } from "@/lib/rooms";

export type BoardProps<State> = {
  match: Match<State>;
  me: string;
  /** How far this device's clock is ahead of the server, in milliseconds. */
  clockOffset: number;
  /** Resolves to false if the move wasn't accepted. */
  onMove: (move: Record<string, unknown>) => Promise<boolean>;
};

export const nameIn = (match: Match<unknown>, id: string, me: string) => (id === me ? "You" : match.names[id] ?? "A player");

export function Clock({ deadlineAt, clockOffset, total }: { deadlineAt: string | null; clockOffset: number; total: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  if (!deadlineAt) return null;
  const left = Math.min(total, Math.max(0, Math.ceil((new Date(deadlineAt).getTime() - (now - clockOffset)) / 1000)));
  const label = total > 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : `${left}s`;
  return (
    <div className={`online-clock ${left <= Math.min(10, total / 3) ? "urgent" : ""}`} role="timer" aria-label={`${left} seconds left`}>
      <span style={{ width: `${(left / total) * 100}%` }} /><b>{label}</b>
    </div>
  );
}

/** Everyone's score while a match is on. */
export function Scores({ match, me, note, score }: {
  match: Match<GroupState>;
  me: string;
  /** A short status for each player, such as "Answered". */
  note?: (id: string) => string | null;
  score?: (id: string) => string;
}) {
  const { players, left, scores } = match.state;
  return (
    <ul className="online-scores">
      {players.map((id) => (
        <li key={id} className={`${id === me ? "is-me" : ""} ${left.includes(id) ? "has-left" : ""}`}>
          <strong>{nameIn(match, id, me)}</strong>
          <b>{score ? score(id) : scores[id] ?? 0}</b>
          <small>{left.includes(id) ? "Left" : note?.(id) ?? ""}</small>
        </li>
      ))}
    </ul>
  );
}

/** The final placings, shown when a match ends. */
export function Standings({ match, me, detail }: { match: Match<GroupState>; me: string; detail: (id: string, score: number) => string }) {
  const { standings, tied, reason, players, left } = match.state;
  if (!standings) return null;
  const mine = standings.find((row) => row.userId === me);
  const winners = standings.filter((row) => row.place === 1).map((row) => nameIn(match, row.userId, me));
  const stayed = players.length - left.length;
  const title = tied ? "It's a draw!"
    : mine?.place === 1 ? (winners.length > 1 ? "You share the win!" : "You win!")
    : `${new Intl.ListFormat("en").format(winners)} ${winners.length > 1 ? "win" : "wins"}!`;
  const note = reason === "left" && stayed < 2 ? "Everyone else left the match." : reason === "timeout" ? "Time ran out." : null;
  return (
    <div className="online-result">
      <div className="online-status" role="status"><strong>{title}</strong>{note && <span>{note}</span>}</div>
      <ol className="online-standings">
        {standings.map((row) => (
          <li key={row.userId} className={row.userId === me ? "is-me" : ""}>
            <b>{row.place}</b>
            <strong>{nameIn(match, row.userId, me)}</strong>
            <span>{row.left ? "Left" : detail(row.userId, row.score)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
