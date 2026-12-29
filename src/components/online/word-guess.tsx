"use client";

import { useCallback, useState } from "react";
import { WordGrid, WordKeyboard, useWordCheck, useWordKeys } from "@/components/word-board";
import type { WordState } from "@/lib/rooms";
import { Avatar } from "@/components/ui/art";
import { Clock, PlayTop, Standings, avatarIn, crowded, nameIn, type BoardProps } from "./shared";

export default function OnlineWordGuess({ match, me, clockOffset, onMove, onLeave }: BoardProps<WordState>) {
  const { state } = match;
  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const isWord = useWordCheck();

  const finished = state.phase === "finished";
  const solved = (state.scores[me] ?? 0) > 0;
  const done = finished || solved || state.guesses.length >= 6;

  const submit = useCallback(async () => {
    if (current.length !== 5) { setNotice("Enter five letters"); return; }
    if (!isWord(current)) { setNotice("We don't know that word"); return; }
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
    else if (/^[a-z]$/.test(key)) { setNotice(""); setCurrent((word) => (word.length < 5 ? word + key : word)); }
  }, [done, sending, submit]);
  useWordKeys(type);

  if (finished && !state.solo) {
    return <>
      <Standings match={match} me={me} detail={(_, score) => (score > 0 ? `Got it in ${7 - score}` : "Didn't get it")} />
      <p className="board-note">The word was <strong>{state.answer?.toUpperCase()}</strong>.</p>
    </>;
  }

  return (
    <div className="word-screen">
      <PlayTop onLeave={onLeave}>{!state.solo && <Clock deadlineAt={match.deadlineAt} clockOffset={clockOffset} total={240} />}</PlayTop>
      {!state.solo && <ul className="rivals">
        {crowded(state.players, me, (id) => state.scores[id] ?? 0, 6).filter((id) => id !== me).map((id) => {
          const rows = state.rivals[id] ?? [];
          const got = (state.scores[id] ?? 0) > 0;
          return (
            <li key={id}>
              <Avatar id={avatarIn(match, id)} size={36} className={got ? "done" : ""} />
              <span><strong>{nameIn(match, id, me)}</strong><small>{state.left.includes(id) ? "Left" : got ? `Got it in ${rows.length}` : rows.length >= 6 ? "Out of tries" : `${rows.length} of 6 tries`}</small></span>
              <div aria-hidden="true">{Array.from({ length: 5 }, (_, col) => <i key={col} className={rows.at(-1)?.[col] ?? ""} />)}</div>
            </li>
          );
        })}
      </ul>}
      <p className="word-status" role="status">
        {solved && state.solo ? "You got it!" : done && state.solo ? `The word was ${state.answer?.toUpperCase()}` : solved ? `You got it in ${state.guesses.length}! Waiting for the others.`
          : done ? `The word was ${state.answer?.toUpperCase()}. Waiting for the others.`
          : notice || `Try ${state.guesses.length + 1} of 6${state.solo ? "" : ". Fewest tries wins."}`}
      </p>
      <WordGrid guesses={state.guesses} current={current} />
      {state.solo && state.guesses.length === 0 && <p className="hint">Green means the right spot. Yellow means the wrong spot.</p>}
      {!done && <WordKeyboard guesses={state.guesses} onKey={type} disabled={sending} />}
    </div>
  );
}
