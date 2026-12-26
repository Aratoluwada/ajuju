"use client";

import { useState } from "react";
import type { RpsState } from "@/lib/rooms";
import { Clock, Scores, Standings, nameIn, type BoardProps } from "./shared";

const PICKS = [
  { id: "rock", name: "Rock", icon: "✊" },
  { id: "paper", name: "Paper", icon: "✋" },
  { id: "scissors", name: "Scissors", icon: "✌️" },
];

export default function OnlineRockPaperScissors({ match, me, clockOffset, onMove }: BoardProps<RpsState>) {
  const { state } = match;
  const [pending, setPending] = useState<{ round: number; pick: string } | null>(null);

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
    setPending({ round: state.round, pick });
    try { await onMove({ round: state.round, pick }); }
    finally { setPending(null); }
  }

  return (
    <section className="online-match" aria-label="Rock Paper Scissors">
      <div className="knowledge-progress"><span>ROUND {state.round + 1} / {state.rounds}</span></div>
      <div className="online-status" role="status">
        <strong>{!revealed ? (picked ? "Locked in" : "Make your pick")
          : best === 0 ? "Nobody scores"
          : twoPlayers ? (gain > 0 ? "You take the round!" : `${nameIn(match, state.players.find((id) => id !== me)!, me)} takes the round`)
          : `You beat ${gain} ${gain === 1 ? "player" : "players"}`}</strong>
        <span>{!revealed ? (picked ? "Waiting for the others." : twoPlayers ? "Nobody can see it until you've both picked." : "You get a point for every player you beat.") : state.round + 1 < state.rounds ? "Next round coming up." : "That was the last round."}</span>
      </div>
      {!revealed && <Clock key={state.round} deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={15} />}
      {revealed ? (
        <ul className="online-reveal">
          {state.players.filter((id) => !state.left.includes(id)).map((id) => {
            const pick = PICKS.find((item) => item.id === state.picks?.[id]);
            return (
              <li key={id} className={(state.gains?.[id] ?? 0) > 0 ? "scored" : ""}>
                <span aria-hidden="true">{pick?.icon ?? "–"}</span>
                <strong>{nameIn(match, id, me)}</strong>
                <small>{pick?.name ?? "No pick"}{(state.gains?.[id] ?? 0) > 0 ? ` +${state.gains![id]}` : ""}</small>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rps-choices online-picks">
          {PICKS.map((pick) => (
            <button key={pick.id} type="button" className={picked === pick.id ? "picked" : ""} disabled={Boolean(picked)} aria-pressed={picked === pick.id} onClick={() => choose(pick.id)}>
              <span>{pick.icon}</span>{pick.name}
            </button>
          ))}
        </div>
      )}
      <Scores match={match} me={me} note={(id) => (!revealed && state.answered.includes(id) ? "Picked" : null)} />
    </section>
  );
}
