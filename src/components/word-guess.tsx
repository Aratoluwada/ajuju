"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const ANSWERS = "about above actor adapt admit adopt adult again agent agree ahead alarm album alert alike allow alone along alter among angle angry apart apple apply arena argue arise array aside asset audio avoid award aware baker basic basis beach began begin being below bench black blame blank blind block board boost booth bound brain brand bread break breed brief bring broad brown build built buyer cable carry catch cause chain chair chart chase cheap check chest chief child china choir civil claim class clean clear click climb clock close cloud coach coast count court cover craft crash cream cross crowd crown curve cycle daily dance delay depth dirty doubt dozen draft drama dream dress drive early earth eight elite empty enjoy enter entry equal error event every exact exist extra faith false fault fiber field fifth fifty final first fixed flash fleet floor focus force forty forum found frame frank fresh front fruit fully funny giant given glass globe going grace grade grand grant grass great green gross group grown guard guess guest guide happy heart heavy horse hotel house human ideal image index inner issue joint judge known label large laser laugh layer learn least leave legal level light limit links lived local logic loose lower lucky lunch magic major maker march match maybe mayor media metal might minor minus mixed model money month moral motor mount mouse mouth movie music needs never night noise north noted novel nurse occur ocean offer often order other ought paint panel paper party peace phase phone photo piece pilot pitch place plain plane plant plate point pound power press price pride prime print prior prize proof proud prove queen quick quiet quite radio raise range rapid reach ready refer right rival river robot rough round route royal rural scale scene scope score sense serve seven shall shape share sharp sheet shelf shell shift shirt shock short shown sight since sixth sixty skill sleep slide small smart smile solid solve sorry sound south space spare speak speed spend spent split sport staff stage stake stand start state steam steel stick still stock stone stood store storm story strip stuck study stuff style sugar suite super sweet table taken taste teach thank their theme there these thick thing think third those three threw throw tight times tired title today topic total touch tough tower track trade train treat trend trial tribe trick tried truck truly trust truth twice union unity until upper upset urban usage usual valid value video virus visit vital voice waste watch water wheel where which while white whole woman women world worry worse worth would write wrong wrote yield young youth".split(" ");

function marks(guess: string, answer: string) {
  const result = Array(5).fill("absent");
  const remaining: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) result[i] = "correct";
    else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === "correct") continue;
    if (remaining[guess[i]] > 0) {
      result[i] = "present";
      remaining[guess[i]]--;
    }
  }
  return result;
}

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
