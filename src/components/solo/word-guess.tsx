"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import GameTop from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import { WordGrid, WordKeyboard, useWordCheck, useWordKeys, type Guess } from "@/components/word-board";
import OnlineWordGuess from "@/components/online/word-guess";
import { getGame } from "@/lib/content/games";
import { WORD_LEVELS, markGuess } from "@/lib/content/words";
import { lastLevel, type Level } from "@/lib/games/levels";
import { recordGame, usePlayer } from "@/lib/player";
import type { Match, WordState } from "@/lib/rooms";
import { useGameMusic } from "@/lib/sound";
import { useSoloMatch } from "@/lib/use-solo-match";
import SoloSetup from "./setup";
import SoloPoints from "./solo-points";
import WhenFinished from "./when-finished";

const game = getGame("word_guess")!;

/** A random word from the level, but not the one just played. */
function pickWord(level: Level, last = "") {
  const words = [...WORD_LEVELS].filter(([word, wordLevel]) => wordLevel === level && word !== last).map(([word]) => word);
  return words[Math.floor(Math.random() * words.length)];
}

type Result = { won: boolean; word: string; tries: number; points: number | undefined; earned: string[] };

export default function SoloWordGuess() {
  const router = useRouter();
  const { status } = usePlayer();
  const solo = useSoloMatch(game.roomKey);
  const [level, setLevel] = useState<Level>(lastLevel);
  const [stage, setStage] = useState<"setup" | "checked" | "practice" | "finished">("setup");
  const [result, setResult] = useState<Result | null>(null);
  const [word, setWord] = useState({ id: 0, answer: "" });

  function practise() {
    setWord(({ id, answer }) => ({ id: id + 1, answer: pickWord(level, answer) }));
    setStage("practice");
  }

  async function begin() {
    if (status !== "member") practise();
    else setStage(await solo.start(null, level) ? "checked" : "setup");
  }

  function finish(won: boolean, answer: string, tries: number, points?: number, matchId?: string) {
    setResult({ won, word: answer.toUpperCase(), tries, points, earned: recordGame({ game: game.id, won, level }, matchId) });
    setStage("finished");
  }

  if (stage === "setup") {
    return <SoloSetup game={game} title="Find the five-letter word" level={level} onLevel={setLevel} note="Fewer tries earn more points" busy={solo.busy || status === "loading"} error={solo.error} onStart={begin} onPractise={practise} />;
  }

  if (stage === "finished" && result) {
    return (
      <RoundOver title={result.won ? "You got it!" : "So close"} note={result.won ? `${result.word} in ${result.tries} ${result.tries === 1 ? "try" : "tries"}.` : `The word was ${result.word}.`} celebrate={result.won} art="word" earned={result.earned} points={<SoloPoints points={result.points} deserved={result.won} />}>
        <button type="button" className="btn" disabled={solo.busy} onClick={begin}>{solo.busy ? "Getting ready" : "New word"}</button>
        <button type="button" className="btn soft" onClick={() => setStage("setup")}>Change level</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  if (stage === "practice") return <LocalWord key={word.id} answer={word.answer} onSkip={practise} onFinish={(won, tries) => finish(won, word.answer, tries)} />;

  const match = solo.match as Match<WordState> | null;
  if (!match) return null;
  const { state } = match;
  return (
    <main className="screen board yellow pale">
      <OnlineWordGuess key={match.id} match={match} me={solo.me} clockOffset={solo.clockOffset} onMove={solo.move} onLeave={() => router.push(`/play/${game.id}`)} />
      {solo.error && <p className="error" role="alert">{solo.error}</p>}
      {match.status === "finished" && <WhenFinished id={match.id} delay={1400} onDone={() => finish((state.scores[solo.me] ?? 0) > 0, state.answer ?? "", state.guesses.length, state.points?.[solo.me], match.id)} />}
    </main>
  );
}

type LocalProps = { answer: string; onSkip: () => void; onFinish: (won: boolean, tries: number) => void };

/** A word checked on this device, for guests. */
function LocalWord({ answer, onSkip, onFinish }: LocalProps) {
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const isWord = useWordCheck();
  useGameMusic();
  const won = guesses.at(-1)?.word === answer;
  const over = won || guesses.length === 6;

  const submit = useCallback(() => {
    if (current.length !== 5) { setNotice("Enter five letters"); return; }
    if (!isWord(current)) { setNotice("We don't know that word"); return; }
    const next = [...guesses, { word: current, marks: markGuess(current, answer) }];
    setGuesses(next);
    setCurrent("");
    setNotice("");
  }, [answer, current, guesses, isWord]);

  const type = useCallback((key: string) => {
    if (over) return;
    if (key === "enter") submit();
    else if (key === "back") setCurrent((word) => word.slice(0, -1));
    else if (/^[a-z]$/.test(key)) { setNotice(""); setCurrent((word) => (word.length < 5 ? word + key : word)); }
  }, [over, submit]);
  useWordKeys(type);

  return (
    <main className="screen yellow pale word-screen">
      <GameTop href="/play/word_guess"><button type="button" className="pill-button" onClick={onSkip}>New word</button></GameTop>
      <p className="word-status" role="status">{over ? (won ? "You got it!" : `The word was ${answer.toUpperCase()}`) : notice || `Try ${guesses.length + 1} of 6`}</p>
      <WordGrid guesses={guesses} current={current} />
      {over
        ? <button type="button" className="btn" onClick={() => onFinish(won, guesses.length)}>Continue</button>
        : <>
          {guesses.length === 0 && <p className="hint">Green means the right spot. Yellow means the wrong spot.</p>}
          <WordKeyboard guesses={guesses} onKey={type} />
        </>}
    </main>
  );
}
