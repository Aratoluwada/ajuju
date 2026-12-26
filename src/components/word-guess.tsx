"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { WORD_GUESS_ANSWERS as ANSWERS, markGuess as marks } from "@/lib/content/words";

const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const pickAnswer = () => ANSWERS[Math.floor(Math.random() * ANSWERS.length)];

export default function WordGuess() {
  const [answer, setAnswer] = useState(pickAnswer);
  const [guesses, setGuesses] = useState<{ word: string; marks: string[] }[]>([]);
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  // Wider list of real words we accept as guesses. Answers only come from ANSWERS.
  const [dictionary, setDictionary] = useState<Set<string> | null>(null);
  const won = guesses.at(-1)?.word === answer;
  const lost = guesses.length === 6 && !won;
  const over = won || lost;

  useEffect(() => {
    let active = true;
    fetch("/words-5.txt")
      .then((response) => { if (!response.ok) throw new Error("Word list unavailable"); return response.text(); })
      .then((text) => { if (active) setDictionary(new Set(text.split("\n"))); })
      .catch(() => { /* Without the list, any five letters are accepted. */ });
    return () => { active = false; };
  }, []);

  const submit = useCallback(() => {
    if (over) return;
    if (current.length !== 5) { setNotice("Enter five letters."); return; }
    if (dictionary && !dictionary.has(current) && !ANSWERS.includes(current)) { setNotice("We don't know that word. Try another."); return; }
    setGuesses((old) => [...old, { word: current, marks: marks(current, answer) }]);
    setCurrent("");
    setNotice("");
  }, [answer, current, dictionary, over]);

  const type = useCallback((key: string) => {
    if (over) return;
    if (key === "enter") submit();
    else if (key === "back") setCurrent((v) => v.slice(0, -1));
    else if (/^[a-z]$/.test(key)) setCurrent((v) => v.length < 5 ? v + key : v);
  }, [over, submit]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      // Let Enter press a focused button, except the on-screen letters.
      if (event.key === "Enter" && event.target instanceof HTMLElement && event.target.closest("a, .word-actions, .dedicated-header")) return;
      if (event.key === "Enter") { event.preventDefault(); type("enter"); }
      else if (event.key === "Backspace") type("back");
      else if (/^[a-z]$/i.test(event.key)) type(event.key.toLowerCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [type]);

  const keyboard = useMemo(() => {
    const state: Record<string, string> = {};
    guesses.forEach(({ word, marks: row }) => word.split("").forEach((letter, index) => {
      const rank = { absent: 0, present: 1, correct: 2 } as Record<string, number>;
      if (!(letter in state) || rank[row[index]] > rank[state[letter]]) state[letter] = row[index];
    }));
    return state;
  }, [guesses]);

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
      <div className="word-grid" aria-label="Word guesses">
        {Array.from({ length: 6 }, (_, row) => {
          const saved = guesses[row];
          const letters = saved ? saved.word.split("") : row === guesses.length ? current.split("") : [];
          return <div className="word-row" key={row}>{Array.from({ length: 5 }, (_, col) => (
            <div className={`word-cell ${saved ? saved.marks[col] : letters[col] ? "typing" : ""}`} key={col}>{letters[col] || ""}</div>
          ))}</div>;
        })}
      </div>
      <div className="word-keyboard">
        {KEY_ROWS.map((row, index) => <div className="word-key-row" key={row}>
          {row.split("").map((letter) => <button key={letter} className={`word-key ${keyboard[letter] || ""}`} onClick={() => type(letter)}>{letter}</button>)}
          {index === 2 && <button className="word-key word-wide" onClick={() => type("back")}>Del</button>}
        </div>)}
      </div>
      <div className="word-actions">
        <button className="restart-button" onClick={() => type("enter")} disabled={over}>Enter</button>
        <button className="restart-button secondary" onClick={restart}>{over ? "New word" : "Shuffle word"}</button>
      </div>
    </div>
  );
}
