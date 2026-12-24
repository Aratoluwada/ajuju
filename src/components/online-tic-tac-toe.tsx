"use client";

import { useEffect, useState } from "react";
import type { RoomMember, TicTacToeMatch } from "@/lib/rooms";

type Props = {
  match: TicTacToeMatch;
  me: string;
  members: RoomMember[];
  /** How far this device's clock is ahead of the server, in milliseconds. */
  clockOffset: number;
  onMove: (cell: number) => Promise<void>;
};

function resultText({ state }: TicTacToeMatch, me: string, rival: string) {
  if (!state.winner) return { title: "It's a draw!", note: "Nobody gave an inch." };
  const won = state.winner === me;
  if (state.reason === "timeout") {
    return won ? { title: "You win!", note: `${rival} ran out of time.` } : { title: "Time's up!", note: `You ran out of time, so ${rival} wins.` };
  }
  if (state.reason === "left") return { title: "You win!", note: `${rival} left the match.` };
  return won ? { title: "You win!", note: "Three in a row." } : { title: `${rival} wins!`, note: "Go again and get your own back." };
}

export default function OnlineTicTacToe({ match, me, members, clockOffset, onMove }: Props) {
  const { state } = match;
  const [pending, setPending] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const playing = match.status === "active";
  const myMark = me === state.x ? "X" : "O";
  const rivalId = me === state.x ? state.o : state.x;
  const nameOf = (id: string) => members.find((member) => member.userId === id)?.displayName ?? "Your friend";
  const winsOf = (id: string) => members.find((member) => member.userId === id)?.wins ?? 0;
  const myTurn = playing && state.turn === me;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [playing]);

  const secondsLeft = match.deadlineAt
    ? Math.min(30, Math.max(0, Math.ceil((new Date(match.deadlineAt).getTime() - (now - clockOffset)) / 1000)))
    : 0;

  async function play(cell: number) {
    if (!myTurn || pending !== null || state.board[cell]) return;
    setPending(cell);
    try { await onMove(cell); }
    finally { setPending(null); }
  }

  const result = playing ? null : resultText(match, me, nameOf(rivalId));

  return (
    <section className="online-match" aria-label="Tic-Tac-Toe match">
      <div className="online-players">
        {[me, rivalId].map((id) => (
          <div key={id} className={`online-player ${playing && state.turn === id ? "is-turn" : ""}`}>
            <span className={`online-mark ${id === state.x ? "mark-x" : "mark-o"}`}>{id === state.x ? "X" : "O"}</span>
            <strong>{id === me ? "You" : nameOf(id)}</strong>
            <small>{winsOf(id)} {winsOf(id) === 1 ? "win" : "wins"}</small>
          </div>
        ))}
      </div>
      <div className="online-status" role="status">
        {result
          ? <><strong>{result.title}</strong><span>{result.note}</span></>
          : <strong>{myTurn ? "Your turn" : `${nameOf(rivalId)}'s turn`}</strong>}
      </div>
      {playing && (
        <div className={`online-clock ${secondsLeft <= 10 ? "urgent" : ""}`} role="timer" aria-label={`${secondsLeft} seconds left`}>
          <span style={{ width: `${(secondsLeft / 30) * 100}%` }} /><b>{secondsLeft}s</b>
        </div>
      )}
      <div className="tic-board">
        {state.board.map((cell, index) => {
          const mark = cell ?? (pending === index ? myMark : null);
          const classes = [
            mark === "X" ? "mark-x" : mark === "O" ? "mark-o" : "",
            state.line?.includes(index) ? "in-line" : "",
            state.last === index && playing ? "is-last" : "",
          ].filter(Boolean).join(" ");
          return (
            <button
              key={index}
              type="button"
              className={classes}
              disabled={!myTurn || pending !== null || cell !== null}
              aria-label={`Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}: ${mark ?? "empty"}`}
              onClick={() => play(index)}
            >{mark}</button>
          );
        })}
      </div>
    </section>
  );
}
