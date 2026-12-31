"use client";

import { useState } from "react";
import type { QuizState } from "@/lib/rooms";
import { useSoundWhen } from "@/lib/sound";
import { Avatar } from "@/components/ui/art";
import { Clock, PlayTop, Scores, Standings, avatarIn, nameIn, type BoardProps } from "./shared";

export default function OnlineQuiz({ match, me, clockOffset, onMove, onLeave }: BoardProps<QuizState>) {
  const { state } = match;
  const [pending, setPending] = useState<{ round: number; choice: number } | null>(null);
  const [moving, setMoving] = useState(false);

  const shown = state.phase === "reveal" || (state.phase === "finished" && state.solo);
  useSoundWhen(shown && (state.myPick == null ? "timeup" : state.myPick === state.answer ? "right" : "wrong"), state.round);

  if (state.phase === "finished" && !state.solo) {
    return <Standings match={match} me={me} detail={(_, score) => `${score} out of ${state.rounds}`} />;
  }

  const { question } = state;
  const revealed = state.phase !== "question";
  const picked = state.myPick ?? (pending?.round === state.round ? pending.choice : null);
  const correct = revealed && picked === state.answer;

  async function choose(choice: number) {
    if (revealed || picked !== null) return;
    setPending({ round: state.round, choice });
    try { await onMove({ round: state.round, choice }); }
    finally { setPending(null); }
  }

  async function next() {
    setMoving(true);
    try { await onMove({ round: state.round, next: true }); }
    finally { setMoving(false); }
  }

  return <>
    <PlayTop onLeave={onLeave} steps={{ total: state.rounds, current: state.round }}>
      {!revealed && <Clock key={state.round} deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={state.seconds ?? 15} />}
    </PlayTop>
    {!state.solo && <Scores match={match} me={me} done={(id) => !revealed && state.answered.includes(id)} />}
    {/* eslint-disable-next-line @next/next/no-img-element -- small local SVG */}
    {question.image && <div className="flag-stage small"><img key={state.round} className="flag" src={question.image} alt="" width={208} height={156} /></div>}
    <h1 className="question">{question.prompt}</h1>
    <div className="answers">
      {question.options.map((option, i) => {
        const look = revealed ? (i === state.answer ? "right" : picked === i ? "wrong" : "faded") : picked === i ? "picked" : picked !== null ? "faded" : "";
        const pickers = revealed ? state.players.filter((id) => state.picks?.[id] === i) : [];
        return (
          <button key={option} type="button" className={`answer ${look}`} disabled={revealed || picked !== null} aria-pressed={picked === i} onClick={() => choose(i)}>
            <span>{option}</span>
            {pickers.length > 5 ? <small>{pickers.length} picked this</small> : pickers.length > 0 && !state.solo && <span className="avatar-pile">{pickers.map((id) => <Avatar key={id} id={avatarIn(match, id)} size={32} label={nameIn(match, id, me)} />)}</span>}
          </button>
        );
      })}
    </div>
    <div className="after-answer" role="status">
      {revealed
        ? <p><strong>{correct ? "Yes!" : picked === null ? "Time's up." : "Not this time."}</strong> {state.fact}</p>
        : <p>{picked === null ? question.category : state.solo ? "Checking your answer." : "Locked in. Waiting for the others."}</p>}
    </div>
    {state.solo && revealed && <button type="button" className="btn" disabled={moving} onClick={next}>{state.round + 1 < state.rounds ? "Next question" : "See my score"}</button>}
  </>;
}
