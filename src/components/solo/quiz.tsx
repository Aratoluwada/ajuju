"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock } from "@/components/online/shared";
import OnlineRace from "@/components/online/race";
import Choice from "@/components/ui/choice";
import QuizBoard from "@/components/ui/quiz-board";
import { RACE_CHOICES, RaceReview, type RaceAnswers, type RaceQuestion } from "@/components/ui/race-board";
import RoundOver from "@/components/ui/round-over";
import { FOOTBALL_CATEGORIES, FOOTBALL_QUESTIONS } from "@/lib/content/football";
import { defaultRace, type CatalogueGame } from "@/lib/content/games";
import { CAPITAL_QUESTIONS, FLAG_QUESTIONS } from "@/lib/content/geography";
import { TRIVIA_QUESTIONS, TRIVIA_TOPICS } from "@/lib/content/trivia";
import { lastLevel, levelName, type Level } from "@/lib/games/levels";
import { buildRound, type Question, type RoundQuestion } from "@/lib/games/quiz";
import { bestKey, recordGame, usePlayer } from "@/lib/player";
import type { Match, QuizState, RaceState } from "@/lib/rooms";
import { useSoloMatch } from "@/lib/use-solo-match";
import LocalQuiz from "./local-quiz";
import LocalRace from "./local-race";
import SoloSetup from "./setup";
import SoloPoints from "./solo-points";
import WhenFinished from "./when-finished";

/** Same value as private.game_options uses for every topic. */
const EVERYTHING = "all";
const SECONDS = 15;

const SETUPS: Record<string, { title: string; questions: Question[]; topics?: readonly string[] }> = {
  flags: { title: "How well do you know flags?", questions: FLAG_QUESTIONS },
  capital: { title: "How well do you know capitals?", questions: CAPITAL_QUESTIONS },
  trivia: { title: "Pick a topic", questions: TRIVIA_QUESTIONS, topics: TRIVIA_TOPICS },
  football_trivia: { title: "Pick a topic", questions: FOOTBALL_QUESTIONS, topics: FOOTBALL_CATEGORIES },
};

type Result = { score: number; total: number; points: number | undefined; earned: string[]; oldBest: number | undefined; race?: RaceResult };
type RaceResult = { questions: RaceQuestion[]; answers: RaceAnswers; seconds: number };

export default function SoloQuiz({ game }: { game: CatalogueGame }) {
  const setup = SETUPS[game.id];
  const router = useRouter();
  const { status, progress } = usePlayer();
  const solo = useSoloMatch(game.roomKey);
  const [topic, setTopic] = useState(EVERYTHING);
  const [level, setLevel] = useState<Level>(lastLevel);
  /** Seconds for the whole round, or 0 when each question has its own time. */
  const [race, setRace] = useState(() => defaultRace(game.roomKey));
  const [stage, setStage] = useState<"setup" | "checked" | "practice" | "finished">("setup");
  const [round, setRound] = useState<{ id: number; questions: RoundQuestion[] }>({ id: 0, questions: [] });
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState<{ round: number; choice: number } | null>(null);
  const [moving, setMoving] = useState(false);
  const seen = useRef(new Set<string>());

  const href = `/play/${game.id}`;
  const imageAlt = game.id === "flags" ? "The flag to name" : "";
  const best = progress.best[bestKey(game.id, level, race)];

  function practise() {
    const pool = setup.questions.filter((item) => item.level === level && (topic === EVERYTHING || item.category === topic));
    setRound(({ id }) => ({ id: id + 1, questions: buildRound(pool, seen.current) }));
    setStage("practice");
  }

  async function begin() {
    // Guests are checked on this device. Members are checked by the server, so their points count.
    if (status !== "member") { practise(); return; }
    setPending(null);
    if (await solo.start(setup.topics ? topic : null, level, race)) setStage("checked");
    else setStage("setup");
  }

  function finish(score: number, total: number, points?: number, matchId?: string, raced?: RaceResult) {
    const earned = recordGame({ game: game.id, won: score >= total / 2, score, level, race }, matchId);
    setResult({ score, total, points, earned, oldBest: best, race: raced });
    setStage("finished");
  }

  if (stage === "setup") {
    return (
      <SoloSetup
        game={game} title={setup.title} level={level} onLevel={setLevel}
        note={best !== undefined ? `Your best is ${best} out of 10` : `${level} ${level === 1 ? "point" : "points"} for each right answer`}
        busy={solo.busy || status === "loading"} error={solo.error} onStart={begin} onPractise={practise}
        extra={<Choice label="Time" value={race} onChange={setRace} options={RACE_CHOICES} />}
      >
        {setup.topics && (
          <div className="topic-grid">
            {[EVERYTHING, ...setup.topics].map((item) => (
              <button key={item} type="button" className="topic" aria-pressed={topic === item} onClick={() => setTopic(item)}>{item === EVERYTHING ? "Everything" : item}</button>
            ))}
          </div>
        )}
      </SoloSetup>
    );
  }

  if (stage === "practice" && race) {
    const { questions } = round;
    return (
      <LocalRace
        key={round.id} tone={game.tone} href={href} round={questions} race={race} imageAlt={imageAlt}
        onFinish={(answers, seconds) => finish(Object.values(answers).filter(({ right }) => right).length, questions.length, undefined, undefined, { questions, answers, seconds })}
      />
    );
  }

  if (stage === "practice") {
    return <LocalQuiz key={round.id} tone={game.tone} href={href} round={round.questions} seconds={SECONDS} imageAlt={imageAlt} onFinish={(score) => finish(score, round.questions.length)} />;
  }

  if (stage === "finished" && result) {
    const { score, total, oldBest, race: raced } = result;
    const inTime = raced && Object.keys(raced.answers).length === total;
    const beat = oldBest !== undefined && score > oldBest;
    const harder = level < 5 ? levelName(level + 1).toLowerCase() : "";
    const note = raced && !beat ? (inTime ? `All ${total} answered in ${raced.seconds} seconds.` : `You got to ${Object.keys(raced.answers).length} of ${total} before time ran out.`)
      : beat ? `That beats your best by ${score - oldBest}.`
      : score >= 8 ? (harder ? `Brilliant. Ready to try ${harder}?` : "On very hard too. Wow.")
      : score >= 5 ? "Nice one. Can you get 8?"
      : "Have another go. The questions change every time.";
    return (
      <RoundOver title={`${score} out of ${total}`} note={note} celebrate={score >= 8 || beat} art={game.sticker} earned={result.earned} points={<><SoloPoints points={result.points} deserved={score > 0} />{raced && <RaceReview questions={raced.questions} answers={raced.answers} />}</>}>
        <button type="button" className="btn" disabled={solo.busy} onClick={begin}>{solo.busy ? "Getting ready" : "Play again"}</button>
        <button type="button" className="btn soft" onClick={() => setStage("setup")}>{setup.topics ? "Change topic, time or level" : "Change time or level"}</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  const match = solo.match;
  if (!match) return null;
  if ("race" in match.state) {
    const raced = match.state as RaceState;
    // The clock also covers a 3 second countdown.
    const seconds = Math.min(raced.race, Math.max(1, (match.seconds ?? raced.race) - 3));
    return (
      <main className={`screen pale race ${game.tone}`}>
        <OnlineRace key={match.id} match={match as Match<RaceState>} me={solo.me} clockOffset={solo.clockOffset} onMove={solo.move} onLeave={() => router.push(href)} imageAlt={imageAlt} />
        {match.status === "finished" && <WhenFinished id={match.id} delay={500} onDone={() => finish(raced.scores[solo.me] ?? 0, raced.rounds, raced.points?.[solo.me], match.id, { questions: raced.questions, answers: raced.mine, seconds })} />}
      </main>
    );
  }
  const state = match.state as QuizState;
  const picked = state.myPick ?? (pending?.round === state.round ? pending.choice : null);

  async function choose(choice: number) {
    if (moving || picked !== null) return;
    setMoving(true);
    setPending({ round: state.round, choice });
    // If it didn't get through, they can tap again.
    if (!await solo.move({ round: state.round, choice })) setPending(null);
    setMoving(false);
  }

  async function next() {
    if (moving) return;
    setMoving(true);
    await solo.move({ round: state.round, next: true });
    setMoving(false);
  }

  return <>
    <QuizBoard
      tone={game.tone} href={href} total={state.rounds} index={state.round}
      timer={state.phase === "question" && picked === null && <Clock key={state.round} deadlineAt={match.deadlineAt} clockOffset={solo.clockOffset} total={state.seconds} />}
      image={state.question.image} imageAlt={imageAlt} prompt={state.question.prompt} options={state.question.options}
      picked={picked} answer={state.answer ?? null} fact={state.fact} busy={moving} error={solo.error}
      onPick={choose} onNext={next}
    />
    {match.status === "finished" && <WhenFinished id={match.id} onDone={() => finish(state.scores[solo.me] ?? 0, state.rounds, state.points?.[solo.me], match.id)} />}
  </>;
}
