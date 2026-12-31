"use client";

import { useState } from "react";
import type { RpsState } from "@/lib/rooms";
import { play, useSoundWhen } from "@/lib/sound";
import { Sticker } from "@/components/ui/art";
import { Clock, PlayTop, Scores, Standings, crowded, nameIn, type BoardProps } from "./shared";

const PICKS = [
  { id: "rock", name: "Rock" },
  { id: "paper", name: "Paper" },
  { id: "scissors", name: "Scissors" },
];

export default function OnlineRockPaperScissors({ match, me, clockOffset, onMove, onLeave }: BoardProps<RpsState>) {
  const { state } = match;
  const [pending, setPending] = useState<{ round: number; pick: string } | null>(null);

  const won = state.gains?.[me] ?? 0;
  const nobody = Math.max(0, ...Object.values(state.gains ?? {})) === 0;
  useSoundWhen(state.phase === "reveal" && (won > 0 ? "right" : nobody ? "draw" : "wrong"), state.round);

  if (state.phase === "finished") {
    return <Standings match={match} me={me} detail={(_, score) => `${score} ${score === 1 ? "point" : "points"}`} />;
  }

  const revealed = state.phase === "reveal";
  const picked = state.myPick ?? (pending?.round === state.round ? pending.pick : null);
  const gain = state.gains?.[me] ?? 0;
  const best = Math.max(0, ...Object.values(state.gains ?? {}));
  const twoPlayers = state.players.length === 2;

  async function choose(pick: string) {
    if (revealed || picked) return;
    play("pick");
    setPending({ round: state.round, pick });
    try { await onMove({ round: state.round, pick }); }
    finally { setPending(null); }
  }

  const title = !revealed ? (picked ? "Locked in" : "Make your pick")
    : best === 0 ? "Nobody scores"
    : twoPlayers ? (gain > 0 ? "You take the round!" : `${nameIn(match, state.players.find((id) => id !== me)!, me)} takes the round`)
    : `You beat ${gain} ${gain === 1 ? "player" : "players"}`;
  const note = !revealed ? (picked ? "Waiting for the others." : twoPlayers ? "Nobody can see it until you've both picked." : "You get a point for every player you beat.") : state.round + 1 < state.rounds ? "Next round coming up." : "That was the last round.";

  return <>
    <PlayTop onLeave={onLeave} steps={{ total: state.rounds, current: state.round }}>
      {!revealed && <Clock key={state.round} deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={15} />}
    </PlayTop>
    <Scores match={match} me={me} done={(id) => !revealed && state.answered.includes(id)} />
    <div className="board-title" role="status"><h1>{title}</h1><p>{note}</p></div>
    {revealed ? (
      <ul className="reveal">
        {crowded(state.players.filter((id) => !state.left.includes(id)), me, (id) => state.gains?.[id] ?? 0, 5).map((id) => {
          const pick = PICKS.find((item) => item.id === state.picks?.[id]);
          const points = state.gains?.[id] ?? 0;
          return (
            <li key={id} className={points > 0 ? "won" : ""}>
              {pick ? <Sticker art={pick.id} size={twoPlayers ? 116 : 72} label={pick.name} /> : <em>No pick</em>}
              <strong>{nameIn(match, id, me)}{points > 0 ? ` +${points}` : ""}</strong>
            </li>
          );
        })}
      </ul>
    ) : (
      <div className="picks">
        {PICKS.map((pick) => (
          <button key={pick.id} type="button" className={picked === pick.id ? "picked" : ""} disabled={Boolean(picked)} aria-pressed={picked === pick.id} onClick={() => choose(pick.id)}>
            <Sticker art={pick.id} size={66} />{pick.name}
          </button>
        ))}
      </div>
    )}
  </>;
}
