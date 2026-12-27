"use client";

import RaceBoard, { RaceReview } from "@/components/ui/race-board";
import type { RaceState } from "@/lib/rooms";
import { useAnswerQueue } from "@/lib/use-answer-queue";
import { Scores, Standings, type BoardProps } from "./shared";

type Props = BoardProps<RaceState> & { imageAlt?: string };

export default function OnlineRace({ match, me, clockOffset, onMove, onLeave, imageAlt }: Props) {
  const { state } = match;
  const send = useAnswerQueue(onMove);

  if (state.phase === "finished" && !state.solo) {
    return <>
      <Standings match={match} me={me} detail={(_, score) => `${score} out of ${state.rounds}`} />
      <RaceReview questions={state.questions} answers={state.mine} />
    </>;
  }

  return (
    <RaceBoard
      onLeave={onLeave} questions={state.questions} race={state.race}
      endsAt={match.deadlineAt ? new Date(match.deadlineAt).getTime() + clockOffset : 0}
      checked={state.mine} imageAlt={imageAlt} onAnswer={send}
    >
      {!state.solo && <Scores match={match} me={me} done={(id) => state.progress[id] >= state.rounds} score={(id) => (id === me ? `${state.scores[id] ?? 0} right` : state.progress[id] >= state.rounds ? "Finished" : "Racing")} />}
    </RaceBoard>
  );
}
