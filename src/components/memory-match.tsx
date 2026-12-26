"use client";

import { useEffect, useRef, useState } from "react";

import MemoryFace from "@/components/memory-face";
import { MEMORY_THEMES as THEMES, type MatchItem } from "@/lib/content/memory-themes";

type Card = { id: number; item: MatchItem };
type Best = { moves: number; seconds: number };

const LEVELS = [
  { pairs: 4, label: "Easy", moveLimit: 12 },
  { pairs: 6, label: "Medium", moveLimit: 18 },
  { pairs: 8, label: "Hard", moveLimit: 26 },
];

const shuffle = <T,>(items: T[]) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const makeCards = (themeId: string, pairs: number): Card[] => {
  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0];
  return shuffle(shuffle(theme.cards).slice(0, pairs).flatMap((item, index) => [
    { id: index * 2, item },
    { id: index * 2 + 1, item },
  ]));
};

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function MemoryMatch() {
  const [themeId, setThemeId] = useState("developers");
  const [pairs, setPairs] = useState(6);
  const [cards, setCards] = useState<Card[]>(() => makeCards("developers", 6));
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);
  const [best, setBest] = useState<Record<string, Best>>({});
  const mismatchTimeout = useRef<number | null>(null);

  const level = LEVELS.find((item) => item.pairs === pairs) ?? LEVELS[1];
  const complete = matched.length === pairs;
  const failed = moves >= level.moveLimit && !complete;
  const finished = complete || failed;
  const bestKey = `${themeId}-${pairs}`;
  const bestHere = best[bestKey];

  useEffect(() => {
    const id = window.setTimeout(() => {
      try { setBest(JSON.parse(localStorage.getItem("ajuju-memory-best-v3") || "{}")); }
      catch { setBest({}); }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!started || finished) return;
    // The clock pauses while the player is in another tab or app.
    const timer = window.setInterval(() => { if (!document.hidden) setSeconds((value) => value + 1); }, 1000);
    return () => window.clearInterval(timer);
  }, [started, finished]);

  useEffect(() => {
    if (!complete) return;
    const id = window.setTimeout(() => {
      let saved: Record<string, Best> = {};
      try { saved = JSON.parse(localStorage.getItem("ajuju-memory-best-v3") || "{}"); }
      catch { saved = {}; }
      const old = saved[bestKey];
      if (!old || moves < old.moves || (moves === old.moves && seconds < old.seconds)) {
        const next = { ...saved, [bestKey]: { moves, seconds } };
        setBest(next);
        try { localStorage.setItem("ajuju-memory-best-v3", JSON.stringify(next)); } catch { /* optional local record */ }
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [complete, bestKey, moves, seconds]);

  useEffect(() => () => {
    if (mismatchTimeout.current) window.clearTimeout(mismatchTimeout.current);
  }, []);

  const reset = (nextTheme = themeId, nextPairs = pairs) => {
    if (mismatchTimeout.current) window.clearTimeout(mismatchTimeout.current);
    setThemeId(nextTheme);
    setPairs(nextPairs);
    setCards(makeCards(nextTheme, nextPairs));
    setOpened([]);
    setMatched([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setSetupComplete(false);
  };

  const playAgain = () => { reset(); setSetupComplete(true); };

  const flip = (cardId: number) => {
    if (finished || opened.length === 2 || opened.includes(cardId)) return;
    const card = cards.find((item) => item.id === cardId);
    if (!card || matched.includes(card.item.id)) return;
    setStarted(true);
    const next = [...opened, cardId];
    setOpened(next);
    if (next.length === 2) {
      setMoves((value) => value + 1);
      const [first, second] = next.map((id) => cards.find((item) => item.id === id)!);
      if (first.item.id === second.item.id) {
        setMatched((value) => [...value, first.item.id]);
        setOpened([]);
      } else {
        mismatchTimeout.current = window.setTimeout(() => {
          setOpened([]);
          mismatchTimeout.current = null;
        }, 750);
      }
    }
  };

  return (
    <div className={`memory-game ${setupComplete ? "memory-playing" : "memory-setup"}`}>
      {!setupComplete && <>
        <p className="game-instruction">Choose a theme and difficulty before starting.</p>
        <div className="memory-theme-picker" aria-label="Choose a card theme">
          {THEMES.map((option) => (
            <button key={option.id} type="button" className={themeId === option.id ? "selected" : ""}
              onClick={() => reset(option.id, pairs)} aria-pressed={themeId === option.id}>
              <span className="memory-theme-icon">{option.icon}</span>
              <span className="memory-theme-copy"><strong>{option.name}</strong><small>{option.description}</small></span>
            </button>
          ))}
        </div>
        <div className="memory-levels">
          {LEVELS.map((option) => (
            <button key={option.pairs} type="button" className={pairs === option.pairs ? "selected" : ""}
              onClick={() => reset(themeId, option.pairs)} aria-pressed={pairs === option.pairs}>
              {option.label}<small>{option.pairs} pairs</small>
            </button>
          ))}
        </div>
        <button type="button" className="memory-start-button" onClick={() => setSetupComplete(true)}>Start game →</button>
      </>}

      {setupComplete && <>
        <div className="memory-meta">
          <span>MOVES <b>{moves}/{level.moveLimit}</b></span>
          <span>TIME <b>{formatTime(seconds)}</b></span>
        </div>
        <div className={`memory-board memory-board-${pairs}`}>
          {cards.map((card) => {
            const shown = opened.includes(card.id) || matched.includes(card.item.id);
            const isMatched = matched.includes(card.item.id);
            return (
              <button key={card.id} type="button" aria-label={shown ? card.item.name : "Hidden card"}
                aria-pressed={shown} disabled={finished || isMatched || opened.includes(card.id) || opened.length === 2}
                className={`memory-card memory-tech-card ${shown ? "revealed" : ""} ${isMatched ? "matched" : ""}`}
                onClick={() => flip(card.id)}>
                {shown ? <MemoryFace item={card.item} /> : <span className="memory-card-back">✳</span>}
              </button>
            );
          })}
        </div>
        {complete && <div className="memory-outcome win-message" role="status">
          <strong>Theme mastered!</strong>
          <span>You matched all {pairs} pairs in {moves} moves and {formatTime(seconds)}.</span>
          {bestHere && <small>Personal best: {bestHere.moves} moves · {formatTime(bestHere.seconds)}</small>}
          <div className="memory-outcome-actions"><button type="button" onClick={playAgain}>Play again</button><button type="button" className="secondary" onClick={() => reset()}>Change theme</button></div>
        </div>}
        {failed && <div className="memory-outcome memory-loss" role="status">
          <strong>Out of moves!</strong>
          <span>You found {matched.length} of {pairs} pairs. Try again.</span>
          <div className="memory-outcome-actions"><button type="button" onClick={playAgain}>Try again</button><button type="button" className="secondary" onClick={() => reset()}>Change theme</button></div>
        </div>}
      </>}
    </div>
  );
}
