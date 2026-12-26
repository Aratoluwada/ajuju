"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import GameTop, { TimeLeft } from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import { FOOTBALL_CATEGORIES, FOOTBALL_QUESTIONS } from "@/lib/content/football";
import type { CatalogueGame } from "@/lib/content/games";
import { CAPITAL_QUESTIONS, FLAG_QUESTIONS } from "@/lib/content/geography";
import { TRIVIA_QUESTIONS, TRIVIA_TOPICS } from "@/lib/content/trivia";
import { buildRound, type Question, type RoundQuestion } from "@/lib/games/quiz";
import { recordGame, usePlayer } from "@/lib/player";

const EVERYTHING = "Everything";
const TIMED_OUT = -1;

type Setup = { questions: Question[]; topics?: readonly string[]; seconds: number | null };

const SETUPS: Record<string, Setup> = {
  flags: { questions: FLAG_QUESTIONS, seconds: 15 },
  capital: { questions: CAPITAL_QUESTIONS, seconds: 15 },
  trivia: { questions: TRIVIA_QUESTIONS, topics: TRIVIA_TOPICS, seconds: 15 },
  football_trivia: { questions: FOOTBALL_QUESTIONS, topics: FOOTBALL_CATEGORIES, seconds: null },
};

export default function SoloQuiz({ game }: { game: CatalogueGame }) {
  const setup = SETUPS[game.id];
  const { progress } = usePlayer();
  const [topic, setTopic] = useState(EVERYTHING);
  const [round, setRound] = useState<RoundQuestion[]>(() => (setup.topics ? [] : buildRound(setup.questions, new Set())));
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [remaining, setRemaining] = useState(setup.seconds ?? 0);
  const [stage, setStage] = useState<"topics" | "playing" | "finished">(setup.topics ? "topics" : "playing");
  const [result, setResult] = useState<{ earned: string[]; oldBest: number | undefined }>({ earned: [], oldBest: undefined });
  const seen = useRef(new Set<string>());

  const current = round[index];
  const playing = stage === "playing";
  const timed = setup.seconds !== null;
  // Running out of time counts as an answer, so it can't be changed afterwards.
  const answered = selected ?? (playing && timed && remaining === 0 ? TIMED_OUT : null);

  useEffect(() => {
    if (!playing || !timed || selected !== null) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [playing, timed, selected, index]);

  function begin(nextTopic = topic) {
    const pool = nextTopic === EVERYTHING ? setup.questions : setup.questions.filter((item) => item.category === nextTopic);
    round.forEach((question) => seen.current.add(question.id));
    setTopic(nextTopic);
    setRound(buildRound(pool, seen.current));
    setIndex(0);
    setScore(0);
    setSelected(null);
    setRemaining(setup.seconds ?? 0);
    setStage("playing");
  }

  function next() {
    if (answered === null) return;
    const total = score + (answered === current.answer ? 1 : 0);
    setScore(total);
    if (index + 1 < round.length) {
      setIndex(index + 1);
      setSelected(null);
      setRemaining(setup.seconds ?? 0);
      return;
    }
    const oldBest = progress.best[game.id];
    setResult({ earned: recordGame({ game: game.id, won: total >= round.length / 2, score: total }), oldBest });
    setStage("finished");
  }

  if (stage === "topics") {
    return (
      <main className={`screen ${game.tone}`}>
        <GameTop href={`/play/${game.id}`} />
        <h1 className="big-title">What do you want to be asked about?</h1>
        <div className="topic-grid">
          {[EVERYTHING, ...setup.topics!].map((item) => <button key={item} type="button" className="topic" onClick={() => begin(item)}>{item}</button>)}
        </div>
      </main>
    );
  }

  if (stage === "finished") {
    const { oldBest } = result;
    const beat = oldBest !== undefined && score > oldBest;
    const note = beat ? `That beats your best by ${score - oldBest}.`
      : score === round.length ? "Every single one. Wow."
      : score >= 8 ? "Brilliant work."
      : score >= 5 ? "Nice one. Can you get 8?"
      : "Have another go. The questions change every time.";
    return (
      <RoundOver title={`${score} out of ${round.length}`} note={note} celebrate={score >= 8 || beat} art={game.sticker} earned={result.earned}>
        <button type="button" className="btn" onClick={() => begin()}>Play again</button>
        {setup.topics && <button type="button" className="btn soft" onClick={() => setStage("topics")}>Change topic</button>}
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  return (
    <main className={`screen pale ${game.tone}`}>
      <GameTop href={`/play/${game.id}`} steps={{ total: round.length, current: index }}>{timed && <TimeLeft seconds={remaining} />}</GameTop>
      {current.image
        // eslint-disable-next-line @next/next/no-img-element -- small local SVG
        ? <div className="flag-stage"><img key={current.id} className="flag" src={current.image} alt={game.id === "flags" ? "The flag to name" : ""} width={264} height={198} /></div>
        : <div className="grow" />}
      <h1 className="question">{current.prompt}</h1>
      <div className="answers">
        {current.options.map((option, i) => {
          const look = answered === null ? "" : i === current.answer ? "right" : answered === i ? "wrong" : "faded";
          return (
            <button key={option} type="button" className={`answer ${look}`} disabled={answered !== null} onClick={() => setSelected(i)}>
              <span>{option}</span>
              {look === "right" ? <small>Correct</small> : look === "wrong" ? <small>Your pick</small> : null}
            </button>
          );
        })}
      </div>
      <div className="after-answer" role="status">
        {answered !== null && <p><strong>{answered === current.answer ? "Yes!" : answered === TIMED_OUT ? "Time's up." : "Not this time."}</strong> {current.fact}</p>}
      </div>
      <button type="button" className="btn" disabled={answered === null} onClick={next}>{index + 1 === round.length ? "See my score" : "Next"}</button>
    </main>
  );
}
