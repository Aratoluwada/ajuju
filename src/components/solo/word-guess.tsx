"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import GameTop from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import { WordGrid, WordKeyboard, useWordCheck, useWordKeys, type Guess } from "@/components/word-board";
import { WORD_GUESS_ANSWERS as ANSWERS, markGuess } from "@/lib/content/words";
import { recordGame } from "@/lib/player";

const randomAnswer = () => ANSWERS[Math.floor(Math.random() * ANSWERS.length)];

export default function SoloWordGuess() {
  const [answer, setAnswer] = useState(randomAnswer);
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [earned, setEarned] = useState<string[]>([]);
  const isWord = useWordCheck();
  const won = guesses.at(-1)?.word === answer;
  const over = won || guesses.length === 6;

  const submit = useCallback(() => {
    if (current.length !== 5) { setNotice("Enter five letters"); return; }
    if (!isWord(current)) { setNotice("We don't know that word"); return; }
    const next = [...guesses, { word: current, marks: markGuess(current, answer) }];
    setGuesses(next);
    setCurrent("");
    setNotice("");
    if (current === answer || next.length === 6) setEarned(recordGame({ game: "word_guess", won: current === answer }));
  }, [answer, current, guesses, isWord]);

  const type = useCallback((key: string) => {
    if (over) return;
    if (key === "enter") submit();
    else if (key === "back") setCurrent((word) => word.slice(0, -1));
    else if (/^[a-z]$/.test(key)) { setNotice(""); setCurrent((word) => (word.length < 5 ? word + key : word)); }
  }, [over, submit]);
  useWordKeys(type);

  function newWord() {
    let next = randomAnswer();
    while (next === answer) next = randomAnswer();
    setAnswer(next);
    setGuesses([]);
    setCurrent("");
    setNotice("");
    setEarned([]);
    setShowResult(false);
  }

  if (showResult) {
    return (
      <RoundOver title={won ? "You got it!" : "So close"} note={won ? `${answer.toUpperCase()} in ${guesses.length} ${guesses.length === 1 ? "try" : "tries"}.` : `The word was ${answer.toUpperCase()}.`} celebrate={won} art="word" earned={earned}>
        <button type="button" className="btn" onClick={newWord}>New word</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  return (
    <main className="screen yellow pale word-screen">
      <GameTop href="/play/word_guess"><button type="button" className="pill-button" onClick={newWord}>New word</button></GameTop>
      <p className="word-status" role="status">{over ? (won ? "You got it!" : `The word was ${answer.toUpperCase()}`) : notice || `Try ${guesses.length + 1} of 6`}</p>
      <WordGrid guesses={guesses} current={current} />
      {over
        ? <button type="button" className="btn" onClick={() => setShowResult(true)}>Continue</button>
        : <>
          {guesses.length === 0 && <p className="hint">Green means the right spot. Yellow means the wrong spot.</p>}
          <WordKeyboard guesses={guesses} onKey={type} />
        </>}
    </main>
  );
}
