"use client";

import { useState } from "react";
import type { QuizState } from "@/lib/rooms";
import { Clock, Scores, Standings, nameIn, type BoardProps } from "./shared";

export default function OnlineQuiz({ match, me, clockOffset, onMove }: BoardProps<QuizState>) {
  const { state } = match;
  const [pending, setPending] = useState<{ round: number; choice: number } | null>(null);

  if (state.phase === "finished") {
    return <Standings match={match} me={me} detail={(_, score) => `${score} / ${state.rounds}`} />;
  }

  const { question } = state;
  const revealed = state.phase === "reveal";
  const picked = state.myPick ?? (pending?.round === state.round ? pending.choice : null);
  const correct = revealed && picked === state.answer;

  async function choose(choice: number) {
    if (revealed || picked !== null) return;
    setPending({ round: state.round, choice });
    try { await onMove({ round: state.round, choice }); }
    finally { setPending(null); }
  }

  return (
    <section className="online-match knowledge-game" aria-label="Quiz">
      <div className="knowledge-progress"><span>QUESTION {state.round + 1} / {state.rounds}</span><span>{question.category.toUpperCase()}</span></div>
      {revealed
        ? <p className="online-next" role="status"><strong>{correct ? "Correct!" : picked === null ? "Time's up!" : "Not quite!"}</strong> {state.fact}</p>
        : <Clock key={state.round} deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={15} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {question.image && <img key={state.round} className="knowledge-flag" src={question.image} alt="" width={160} height={120} />}
      <h2 className="knowledge-question">{question.prompt}</h2>
      <div className="knowledge-options">
        {question.options.map((option, i) => {
          const look = revealed ? (i === state.answer ? "correct" : picked === i ? "incorrect" : "") : picked === i ? "picked" : "";
          const others = revealed ? state.players.filter((id) => id !== me && state.picks?.[id] === i).map((id) => nameIn(match, id, me)) : [];
          return (
            <button key={option} type="button" className={look} disabled={revealed || picked !== null} aria-pressed={picked === i} onClick={() => choose(i)}>
              <span>{String.fromCharCode(65 + i)}</span>
              <em>{option}{others.length > 0 && <small>{others.join(", ")}</small>}</em>
            </button>
          );
        })}
      </div>
      {!revealed && <p className="online-hint" role="status">{picked === null ? "Pick an answer." : "Locked in. Waiting for the others."}</p>}
      <Scores match={match} me={me} note={(id) => (!revealed && state.answered.includes(id) ? "Answered" : null)} />
    </section>
  );
}
