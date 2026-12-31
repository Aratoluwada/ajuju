"use client";

import { useEffect, useRef, useState } from "react";
import MemoryFace from "@/components/memory-face";
import { MEMORY_THEMES } from "@/lib/content/memory-themes";
import type { MemoryState } from "@/lib/rooms";
import { play, useSoundOnMore, useSoundWhen } from "@/lib/sound";
import { Clock, Elapsed, PlayTop, Scores, Standings, type BoardProps } from "./shared";

const MISS_SHOWN_MS = 900;
const movesText = (moves = 0) => `${moves} ${moves === 1 ? "move" : "moves"}`;

export default function OnlineMemoryMatch({ match, me, clockOffset, onMove, onLeave }: BoardProps<MemoryState>) {
  const { state } = match;
  const [pending, setPending] = useState<number[]>([]);
  const [hiddenMiss, setHiddenMiss] = useState("");
  // Flips are sent one after another, so quick taps can't arrive out of order.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useSoundOnMore("match", state.board.found.length);
  const missKey = state.board.missed ? `${state.moves[me]}:${state.board.missed.join()}` : "";
  useEffect(() => {
    if (!missKey) return;
    const timer = window.setTimeout(() => setHiddenMiss(missKey), MISS_SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [missKey]);

  useSoundWhen(missKey !== "" && "miss", missKey);
  const pairs = state.cards / 2;
  if (state.phase === "finished" && !state.solo) {
    return <Standings match={match} me={me} detail={(id, score) => `${score} of ${pairs} pairs, ${movesText(state.moves[id])}`} />;
  }

  const theme = MEMORY_THEMES.find((item) => item.id === state.theme) ?? MEMORY_THEMES[0];
  const missShown = missKey !== "" && missKey !== hiddenMiss && pending.length === 0;
  const isUp = (card: number) =>
    state.board.found.includes(card) || state.board.open === card || (missShown && state.board.missed!.includes(card));
  // Up to two cards at a time: the open one, plus any still on their way.
  const waiting = pending.length + (state.board.open === null ? 0 : 1) >= 2;

  function flip(card: number) {
    if (state.phase === "finished" || waiting || missShown || isUp(card) || pending.includes(card)) return;
    play("flip");
    setPending((cards) => [...cards, card]);
    queue.current = queue.current
      .then(async () => { await onMove({ card }); })
      .finally(() => setPending((cards) => cards.filter((item) => item !== card)));
  }

  return <>
    <PlayTop onLeave={onLeave}>
      {state.solo
        ? <Elapsed deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={900} />
        : <Clock deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={300} />}
    </PlayTop>
    {state.solo && state.limit !== null
      ? <div className="moves" role="status"><strong>{state.limit - (state.moves[me] ?? 0)}</strong> {state.limit - (state.moves[me] ?? 0) === 1 ? "move" : "moves"} left</div>
      : <>
        <Scores match={match} me={me} score={(id) => `${state.scores[id] ?? 0} of ${pairs}`} />
        <p className="board-note">First to find all {pairs} pairs wins.</p>
      </>}
    <div className={`memory-board pairs-${pairs}`}>
      {Array.from({ length: state.cards }, (_, card) => {
        const up = isUp(card);
        const item = up ? theme.cards[state.faces[card]] : undefined;
        return (
          <button
            key={card}
            type="button"
            className={`memory-card ${item ? "up" : ""} ${state.board.found.includes(card) ? "found" : ""} ${pending.includes(card) ? "sending" : ""}`}
            aria-label={item ? item.name : `Hidden card ${card + 1}`}
            disabled={up || waiting || missShown}
            onClick={() => flip(card)}
          >{item && <MemoryFace item={item} />}</button>
        );
      })}
    </div>
  </>;
}
