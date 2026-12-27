"use client";

import { useState } from "react";
import RaceBoard, { type RaceAnswers } from "@/components/ui/race-board";
import type { RoundQuestion } from "@/lib/games/quiz";

const LEAD_MS = 3_000;

type Props = { tone: string; href: string; round: RoundQuestion[]; race: number; imageAlt?: string; onFinish: (answers: RaceAnswers, seconds: number) => void };

/** A race checked on this device, for guests. It earns no points. */
export default function LocalRace({ tone, href, round, race, imageAlt, onFinish }: Props) {
  const [endsAt] = useState(() => Date.now() + LEAD_MS + race * 1000);
  const [answers, setAnswers] = useState<RaceAnswers>({});

  function answer(question: number, choice: number) {
    const next = { ...answers, [question]: { choice, right: choice === round[question].answer } };
    setAnswers(next);
    if (Object.keys(next).length === round.length) onFinish(next, Math.round(race - (endsAt - Date.now()) / 1000));
  }

  return (
    <main className={`screen pale race ${tone}`}>
      <RaceBoard href={href} questions={round} race={race} endsAt={endsAt} checked={answers} imageAlt={imageAlt} onAnswer={answer} onTimeUp={() => onFinish(answers, race)} />
    </main>
  );
}
