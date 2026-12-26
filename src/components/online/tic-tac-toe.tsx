"use client";

import { useState } from "react";
import type { Match, RoomMember, TicTacToeState } from "@/lib/rooms";
import { Avatar } from "@/components/ui/art";
import TicBoard from "@/components/ui/tic-board";
import { Clock, PlayTop, Winner, avatarIn, type BoardProps } from "./shared";

type Props = BoardProps<TicTacToeState> & { members: RoomMember[] };

function resultText({ state }: Match<TicTacToeState>, me: string, rival: string) {
  if (!state.winner) return { title: "It's a draw!", note: "Nobody gave an inch." };
  const won = state.winner === me;
  if (state.reason === "timeout") {
    return won ? { title: "You win!", note: `${rival} ran out of time.` } : { title: "Time's up!", note: `You ran out of time, so ${rival} wins.` };
  }
  if (state.reason === "left") return { title: "You win!", note: `${rival} left the match.` };
  return won ? { title: "You win!", note: "Three in a row." } : { title: `${rival} wins!`, note: "Go again and get your own back." };
}

export default function OnlineTicTacToe({ match, me, members, clockOffset, onMove, onLeave }: Props) {
  const { state } = match;
  const [pending, setPending] = useState<number | null>(null);

  const playing = match.status === "active";
  const myMark = me === state.x ? "X" : "O";
  const rivalId = me === state.x ? state.o : state.x;
  const nameOf = (id: string) => match.names[id] ?? "Your friend";
  const winsOf = (id: string) => members.find((member) => member.userId === id)?.wins ?? 0;
  const myTurn = playing && state.turn === me;

  async function play(cell: number) {
    if (!myTurn || pending !== null || state.board[cell]) return;
    setPending(cell);
    try { await onMove({ cell }); }
    finally { setPending(null); }
  }

  const result = playing ? null : resultText(match, me, nameOf(rivalId));
  const winner = state.winner ? [avatarIn(match, state.winner)] : [];
  const board = state.board.map((cell, index) => cell ?? (pending === index ? myMark : null));

  return <>
    {playing && <PlayTop onLeave={onLeave}><Clock deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={30} /></PlayTop>}
    {result && <Winner avatars={winner} title={result.title} note={result.note} />}
    <div className="versus">
      {[me, rivalId].map((id) => (
        <div key={id} className={playing && state.turn === id ? "on" : ""}>
          <Avatar id={avatarIn(match, id)} size={48} />
          <span><strong>{id === me ? "You" : nameOf(id)}</strong><small>{winsOf(id)} {winsOf(id) === 1 ? "win" : "wins"}</small></span>
        </div>
      ))}
    </div>
    {playing && <h1 className="turn" role="status">{myTurn ? "Your turn" : `${nameOf(rivalId)}'s turn`}</h1>}
    <TicBoard board={board} line={state.line} last={playing ? state.last : null} locked={!myTurn || pending !== null} onPlay={play} />
    {playing && <p className="board-note">You are the {myMark === "X" ? "pink X" : "blue O"}</p>}
  </>;
}
