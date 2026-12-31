"use client";

import { useCallback, useEffect, useState } from "react";
import { WORD_GUESS_ANSWERS } from "@/lib/content/words";
import { play, useSoundOnMore } from "@/lib/sound";

export type Guess = { word: string; marks: string[] };

const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const RANK: Record<string, number> = { absent: 0, present: 1, correct: 2 };

/** Checks a guess against the wider word list. Accepts anything until it loads. */
export function useWordCheck() {
  const [dictionary, setDictionary] = useState<Set<string> | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/words-5.txt")
      .then((response) => { if (!response.ok) throw new Error("Word list unavailable"); return response.text(); })
      .then((text) => { if (active) setDictionary(new Set(text.split("\n"))); })
      .catch(() => { /* Without the list, any five letters are accepted. */ });
    return () => { active = false; };
  }, []);
  return useCallback((word: string) => !dictionary || dictionary.has(word) || WORD_GUESS_ANSWERS.includes(word), [dictionary]);
}

/** Sends "a" to "z", "enter" and "back" from a real keyboard. */
export function useWordKeys(type: (key: string) => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement) {
        if (event.target.closest("input, select, textarea")) return;
        // Let Enter press a focused button, except the on-screen letters.
        if (event.key === "Enter" && event.target.closest("a, button:not(.word-key)")) return;
      }
      if (event.key === "Enter") { event.preventDefault(); type("enter"); }
      else if (event.key === "Backspace") type("back");
      else if (/^[a-z]$/i.test(event.key)) type(event.key.toLowerCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [type]);
}

export function WordGrid({ guesses, current }: { guesses: Guess[]; current: string }) {
  const solved = guesses.at(-1)?.marks.every((mark) => mark === "correct") ?? false;
  // Also covers letters typed on a real keyboard.
  useSoundOnMore("key", current.length);
  useSoundOnMore(solved ? "match" : "row", guesses.length);
  return (
    <div className="word-grid" aria-label="Word guesses">
      {Array.from({ length: 6 }, (_, row) => {
        const saved = guesses[row];
        const letters = saved ? saved.word.split("") : row === guesses.length ? current.split("") : [];
        return <div className="word-row" key={row}>{Array.from({ length: 5 }, (_, col) => (
          <div className={`word-cell ${saved ? saved.marks[col] : letters[col] ? "typing" : ""}`} key={col}>{letters[col] || ""}</div>
        ))}</div>;
      })}
    </div>
  );
}

export function WordKeyboard({ guesses, onKey, disabled = false }: { guesses: Guess[]; onKey: (key: string) => void; disabled?: boolean }) {
  const state: Record<string, string> = {};
  guesses.forEach(({ word, marks }) => word.split("").forEach((letter, index) => {
    if (!(letter in state) || RANK[marks[index]] > RANK[state[letter]]) state[letter] = marks[index];
  }));
  return (
    <div className="word-keyboard">
      {KEY_ROWS.map((row, index) => (
        <div key={row}>
          {index === 2 && <button type="button" className="word-key wide enter" disabled={disabled} onClick={() => onKey("enter")}>Enter</button>}
          {row.split("").map((letter) => <button key={letter} type="button" className={`word-key ${state[letter] || ""}`} onClick={() => onKey(letter)}>{letter}</button>)}
          {index === 2 && <button type="button" className="word-key wide" onClick={() => { play("key", { rate: 0.8 }); onKey("back"); }}>Del</button>}
        </div>
      ))}
    </div>
  );
}
