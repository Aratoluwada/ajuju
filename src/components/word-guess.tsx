"use client";

import { useCallback, useState } from "react";
import { WordGrid, WordKeyboard, useWordCheck, useWordKeys } from "@/components/word-board";
import { WORD_GUESS_ANSWERS as ANSWERS, markGuess as marks } from "@/lib/content/words";

const pickAnswer = () => ANSWERS[Math.floor(Math.random() * ANSWERS.length)];

export default function WordGuess() {
  const [answer, setAnswer] = useState(pickAnswer);
  const [guesses, setGuesses] = useState<{ word: string; marks: string[] }[]>([]);
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const isWord = useWordCheck();
  const won = guesses.at(-1)?.word === answer;
  const lost = guesses.length === 6 && !won;
  const over = won || lost;

  const submit = useCallback(() => {
    if (over) return;
    if (current.length !== 5) { setNotice("Enter five letters."); return; }
    if (!isWord(current)) { setNotice("We don't know that word. Try another."); return; }
    setGuesses((old) => [...old, { word: current, marks: marks(current, answer) }]);
    setCurrent("");
    setNotice("");
  }, [answer, current, isWord, over]);

  const type = useCallback((key: string) => {
    if (over) return;
    if (key === "enter") submit();
    else if (key === "back") setCurrent((v) => v.slice(0, -1));
    else if (/^[a-z]$/.test(key)) setCurrent((v) => v.length < 5 ? v + key : v);
  }, [over, submit]);

  useWordKeys(type);

  const restart = () => {
    let next = pickAnswer();
    while (next === answer && ANSWERS.length > 1) next = pickAnswer();
    setAnswer(next); setGuesses([]); setCurrent(""); setNotice("");
  };

  return (
    <div className="word-game">
      <p className="game-instruction">Guess the five-letter word in six tries. Purple means the right letter in the right spot; yellow means the right letter in the wrong spot.</p>
      <p className="word-status" role="status" aria-live="polite">
        {won ? `You got it in ${guesses.length} ${guesses.length === 1 ? "guess" : "guesses"}!` : lost ? `The word was ${answer.toUpperCase()}.` : notice || `Guess ${guesses.length + 1} of 6`}
      </p>
      <WordGrid guesses={guesses} current={current} />
      <WordKeyboard guesses={guesses} onKey={type} />
      <div className="word-actions">
        <button className="restart-button" onClick={() => type("enter")} disabled={over}>Enter</button>
        <button className="restart-button secondary" onClick={restart}>{over ? "New word" : "Shuffle word"}</button>
      </div>
    </div>
  );
}
