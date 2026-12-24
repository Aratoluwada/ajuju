"use client";

import { useCallback, useState } from "react";
import { WordGrid, WordKeyboard, useWordCheck, useWordKeys } from "@/components/word-board";
import type { WordState } from "@/lib/rooms";
import { Clock, Standings, nameIn, type BoardProps } from "./shared";

export default function OnlineWordGuess({ match, me, clockOffset, onMove }: BoardProps<WordState>) {
  const { state } = match;
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const isWord = useWordCheck();

  const finished = state.phase === "finished";
  const solved = (state.scores[me] ?? 0) > 0;
  const done = finished || solved || state.guesses.length >= 6;

  const submit = useCallback(async () => {
    if (current.length !== 5) { setNotice("Enter five letters."); return; }
    if (!isWord(current)) { setNotice("We don't know that word. Try another."); return; }
    setSending(true);
    setNotice("");
    try {
      if (await onMove({ word: current, try: state.guesses.length })) setCurrent("");
    } finally { setSending(false); }
  }, [current, isWord, onMove, state.guesses.length]);

  const type = useCallback((key: string) => {
    if (done || sending) return;
    if (key === "enter") void submit();
    else if (key === "back") setCurrent((word) => word.slice(0, -1));
    else if (/^[a-z]$/.test(key)) setCurrent((word) => (word.length < 5 ? word + key : word));
  }, [done, sending, submit]);
  useWordKeys(type);

  if (finished) {
    return <>
      <Standings match={match} me={me} detail={(_, score) => (score > 0 ? `Got it in ${7 - score}` : "Didn't get it")} />
      <p className="online-hint">The word was <strong>{state.answer?.toUpperCase()}</strong>.</p>
    </>;
  }

  return (
    <section className="online-match word-game" aria-label="Word Guess">
      <p className="online-hint">Everyone has the same word. Fewest tries wins, then the fastest.</p>
      <Clock deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={240} />
      <ul className="online-rivals">
        {state.players.filter((id) => id !== me).map((id) => {
          const rows = state.rivals[id] ?? [];
          const got = (state.scores[id] ?? 0) > 0;
          return (
            <li key={id}>
              <strong>{nameIn(match, id, me)}</strong>
              <div aria-hidden="true">{Array.from({ length: 6 }, (_, row) => (
                <span key={row}>{Array.from({ length: 5 }, (_, col) => <i key={col} className={rows[row]?.[col] ?? ""} />)}</span>
              ))}</div>
              <small>{state.left.includes(id) ? "Left" : got ? `Got it in ${rows.length}` : rows.length >= 6 ? "Out of tries" : `${rows.length} of 6 tries`}</small>
            </li>
          );
        })}
      </ul>
      <p className="word-status" role="status">
        {solved ? `You got it in ${state.guesses.length}! Waiting for the others.`
          : done ? `The word was ${state.answer?.toUpperCase()}. Waiting for the others.`
          : notice || `Guess ${state.guesses.length + 1} of 6`}
      </p>
      <WordGrid guesses={state.guesses} current={current} />
      {!done && <>
        <WordKeyboard guesses={state.guesses} onKey={type} />
        <div className="word-actions"><button type="button" className="restart-button" disabled={sending} onClick={() => type("enter")}>Enter</button></div>
      </>}
    </section>
  );
}
