"use client";

import { useState } from "react";
import Link from "next/link";
import LocalQuiz from "@/components/solo/local-quiz";
import RoundOver from "@/components/ui/round-over";
import { buildRound, type Question, type RoundQuestion } from "@/lib/games/quiz";
import { toQuizQuestions } from "@/lib/packs";
import { usePack } from "@/lib/use-pack";
import PackStatus from "./pack-status";

export default function PackPractice({ id }: { id: string }) {
  const { status, pack } = usePack(id);
  if (status !== "ready") return <PackStatus status={status} />;
  return <Practice id={id} questions={toQuizQuestions(pack)} />;
}

function Practice({ id, questions }: { id: string; questions: Question[] }) {
  const [seen] = useState(() => new Set<string>());
  const [round, setRound] = useState<{ id: number; questions: RoundQuestion[] }>(() => ({ id: 0, questions: buildRound(questions, seen, Math.min(10, questions.length)) }));
  const [score, setScore] = useState<number | null>(null);
  const total = round.questions.length;

  if (score === null) {
    return <LocalQuiz key={round.id} tone="pink" href={`/questions/${id}`} round={round.questions} seconds={null} onFinish={setScore} />;
  }

  function again() {
    setRound(({ id: last }) => ({ id: last + 1, questions: buildRound(questions, seen, Math.min(10, questions.length)) }));
    setScore(null);
  }

  return (
    <RoundOver title={`${score} out of ${total}`} note={score === total ? "Every single one. Wow." : "Each round picks questions you haven't seen first."} celebrate={score >= total * 0.8} art="pack" earned={[]}>
      <button type="button" className="btn" onClick={again}>Practise again</button>
      <Link href={`/questions/${id}`} className="btn plain">Back to the quiz</Link>
    </RoundOver>
  );
}
