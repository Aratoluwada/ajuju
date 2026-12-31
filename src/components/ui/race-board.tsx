"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { play, useGameMusic, useSoundWhen } from "@/lib/sound";
import GameTop from "./game-top";

export type RaceQuestion = { prompt: string; image?: string | null; options: string[]; answer?: number; fact?: string };
export type RaceAnswers = Record<number, { choice: number; right: boolean }>;

export const RACE_CHOICES = [{ value: 0, label: "15s each" }, { value: 30, label: "Race: 30s" }, { value: 60, label: "Race: 60s" }];

type Props = {
  tone?: string;
  href?: string;
  onLeave?: () => void;
  questions: RaceQuestion[];
  /** Seconds for the whole race. */
  race: number;
  /** When the time is up, on this device's clock. */
  endsAt: number;
  /** Answers that have been checked. */
  checked: RaceAnswers;
  imageAlt?: string;
  onAnswer: (question: number, choice: number) => void;
  onTimeUp?: () => void;
  /** Everyone's scores, when playing with friends. */
  children?: React.ReactNode;
};

/** All the questions against one clock. The next one comes as soon as you answer. */
export default function RaceBoard({ href, onLeave, questions, race, endsAt, checked, imageAlt = "", onAnswer, onTimeUp, children }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [picks, setPicks] = useState<Record<number, number>>({});
  const timeUp = useEffectEvent(() => onTimeUp?.());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    const end = window.setTimeout(() => timeUp(), Math.max(0, endsAt - Date.now()));
    return () => { window.clearInterval(timer); window.clearTimeout(end); };
  }, [endsAt]);

  // Has every flag ready before it's needed.
  useEffect(() => {
    questions.forEach(({ image }) => { if (image) new Image().src = image; });
  }, [questions]);

  const left = Math.max(0, (endsAt - now) / 1000);
  const waiting = left > race;
  const index = questions.findIndex((_, i) => picks[i] === undefined && !checked[i]);
  const done = index === -1;
  const over = left === 0;
  const current = questions[index];

  useGameMusic();
  const countdown = Math.ceil(left - race);
  useSoundWhen(waiting && countdown <= 3 && "count", countdown);
  useSoundWhen(!waiting && left > race - 1 && "go");
  const second = Math.ceil(left);
  useSoundWhen(!waiting && !done && second > 0 && second <= 5 && "tick", second, { rate: second <= 2 ? 1.2 : 1 });
  useSoundWhen(over && !done && "timeup");
  // Answers are checked while the next question is already up.
  const right = Object.values(checked).filter((item) => item.right).length;
  const wrong = Object.keys(checked).length - right;
  const heard = useRef({ right, wrong });
  useEffect(() => {
    if (right > heard.current.right) play("right");
    else if (wrong > heard.current.wrong) play("wrong", { volume: 0.7 });
    heard.current = { right, wrong };
  }, [right, wrong]);

  function pick(choice: number) {
    if (waiting || over || done) return;
    setPicks({ ...picks, [index]: choice });
    onAnswer(index, choice);
  }

  return <>
    <GameTop href={href} onClose={onLeave} label="Leave the race">
      <div className={`race-seconds ${left <= 10 ? "urgent" : ""}`} role="timer" aria-label={`${Math.ceil(Math.min(left, race))} seconds left`}>{Math.ceil(Math.min(left, race))}</div>
    </GameTop>
    <div className={`race-time ${left <= 10 ? "urgent" : ""}`} aria-hidden="true"><i style={{ width: `${Math.min(100, (left / race) * 100)}%` }} /></div>
    <div className="steps" role="img" aria-label={`${Object.keys(checked).length} of ${questions.length} answered`} style={{ flex: "none", gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))` }}>
      {questions.map((_, i) => <span key={i} className={checked[i] ? (checked[i].right ? "right" : "wrong") : picks[i] !== undefined ? "done" : i === index ? "now" : ""} />)}
    </div>
    {children}
    {waiting
      ? <div className="race-message" role="status"><p>{questions.length} questions, {race} seconds</p><strong key={Math.ceil(left - race)}>{Math.ceil(left - race)}</strong><p>Get ready</p></div>
      : over || done
        ? <div className="race-message" role="status"><h1>{done ? "All done!" : "Time's up!"}</h1><p>{done && !over && children ? "Waiting for the others to finish." : "Adding up the score."}</p></div>
        : <>
          {current.image
            // eslint-disable-next-line @next/next/no-img-element -- small local SVG
            ? <div className="flag-stage"><img key={index} className="flag" src={current.image} alt={imageAlt} width={232} height={174} /></div>
            : <div className="grow" />}
          <h1 key={index} className={`question race-question ${current.prompt.length > 90 ? "long" : ""}`}>{current.prompt}</h1>
          <div className="answers">
            {current.options.map((option, i) => <button key={`${index}-${option}`} type="button" className="answer" onClick={() => pick(i)}><span>{option}</span></button>)}
          </div>
        </>}
  </>;
}

/** The right answers, because nobody has time to read them during a race. */
export function RaceReview({ questions, answers }: { questions: RaceQuestion[]; answers: RaceAnswers }) {
  return (
    <details className="race-review">
      <summary>See the answers</summary>
      <ol>
        {questions.map((question, i) => {
          const mine = answers[i];
          return (
            <li key={question.prompt + i} className={mine?.right ? "right" : "wrong"}>
              {question.image && (
                // eslint-disable-next-line @next/next/no-img-element -- small local SVG
                <img src={question.image} alt="" width={48} height={36} />
              )}
              <span>
                <small>{question.prompt}</small>
                <strong>{question.answer !== undefined ? question.options[question.answer] : ""}</strong>
                {!mine?.right && <small>{mine ? `You said ${question.options[mine.choice]}` : "You didn't get to this one"}</small>}
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
