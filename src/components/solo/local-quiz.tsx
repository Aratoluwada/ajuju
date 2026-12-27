"use client";

import { useEffect, useState } from "react";
import { TimeLeft } from "@/components/ui/game-top";
import QuizBoard, { TIMED_OUT } from "@/components/ui/quiz-board";
import type { RoundQuestion } from "@/lib/games/quiz";

type Props = {
  tone: string;
  href: string;
  round: RoundQuestion[];
  /** Null for no clock. */
  seconds: number | null;
  imageAlt?: string;
  onFinish: (score: number) => void;
};

/** A round checked on this device, for guests and for practising. It earns no points. */
export default function LocalQuiz({ tone, href, round, seconds, imageAlt, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [remaining, setRemaining] = useState(seconds ?? 0);
  const current = round[index];
  const timed = seconds !== null;
  // Running out of time counts as an answer, so it can't be changed afterwards.
  const picked = selected ?? (timed && remaining === 0 ? TIMED_OUT : null);

  useEffect(() => {
    if (!timed || selected !== null) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [timed, selected, index]);

  function next() {
    const total = score + (picked === current.answer ? 1 : 0);
    if (index + 1 === round.length) { onFinish(total); return; }
    setScore(total);
    setIndex(index + 1);
    setSelected(null);
    setRemaining(seconds ?? 0);
  }

  return (
    <QuizBoard
      tone={tone} href={href} total={round.length} index={index} timer={timed && <TimeLeft seconds={remaining} />}
      image={current.image} imageAlt={imageAlt} prompt={current.prompt} options={current.options}
      picked={picked} answer={picked === null ? null : current.answer} fact={current.fact}
      onPick={setSelected} onNext={next}
    />
  );
}
