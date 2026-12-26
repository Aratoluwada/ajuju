"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import MemoryFace from "@/components/memory-face";
import Choice from "@/components/ui/choice";
import GameTop from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import { MEMORY_THEMES as THEMES, type MatchItem } from "@/lib/content/memory-themes";
import { shuffle } from "@/lib/games/quiz";
import { recordGame } from "@/lib/player";

type Card = { id: number; item: MatchItem };
type Best = { moves: number; seconds: number };

const BEST_KEY = "ajuju-memory-best-v3";
const LEVELS = [
  { pairs: 4, label: "Easy", moveLimit: 12 },
  { pairs: 6, label: "Medium", moveLimit: 18 },
  { pairs: 8, label: "Hard", moveLimit: 26 },
];

const makeCards = (themeId: string, pairs: number): Card[] => {
  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0];
  return shuffle(shuffle(theme.cards).slice(0, pairs).flatMap((item, index) => [{ id: index * 2, item }, { id: index * 2 + 1, item }]));
};
const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function readBest(): Record<string, Best> {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || "{}"); } catch { return {}; }
}

export default function SoloMemoryMatch() {
  const [themeId, setThemeId] = useState("animals");
  const [pairs, setPairs] = useState(6);
  const [cards, setCards] = useState<Card[]>([]);
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [stage, setStage] = useState<"setup" | "playing" | "finished">("setup");
  const [result, setResult] = useState<{ won: boolean; note: string; earned: string[] }>({ won: false, note: "", earned: [] });
  const timer = useRef<number | undefined>(undefined);

  const level = LEVELS.find((item) => item.pairs === pairs) ?? LEVELS[1];
  const running = stage === "playing" && (moves > 0 || opened.length > 0);

  useEffect(() => {
    if (!running) return;
    // The clock pauses while the player is in another tab or app.
    const clock = window.setInterval(() => { if (!document.hidden) setSeconds((value) => value + 1); }, 1000);
    return () => window.clearInterval(clock);
  }, [running]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function start() {
    window.clearTimeout(timer.current);
    setCards(makeCards(themeId, pairs));
    setOpened([]);
    setMatched([]);
    setMoves(0);
    setSeconds(0);
    setStage("playing");
  }

  function finish(won: boolean, usedMoves: number, found: number) {
    let note = `You found ${found} of ${pairs} pairs.`;
    if (won) {
      const all = readBest();
      const key = `${themeId}-${pairs}`;
      const old = all[key];
      const better = !old || usedMoves < old.moves || (usedMoves === old.moves && seconds < old.seconds);
      if (better) try { localStorage.setItem(BEST_KEY, JSON.stringify({ ...all, [key]: { moves: usedMoves, seconds } })); } catch { /* optional */ }
      note = `${usedMoves} moves in ${formatTime(seconds)}. ${!old ? "" : better ? "Your best yet!" : `Your best is ${old.moves} moves.`}`.trim();
    }
    const earned = recordGame({ game: "memory", won });
    timer.current = window.setTimeout(() => {
      setResult({ won, note, earned });
      setStage("finished");
    }, 900);
  }

  function flip(card: Card) {
    if (opened.length === 2 || opened.includes(card.id) || matched.includes(card.item.id) || matched.length === pairs || moves >= level.moveLimit) return;
    const next = [...opened, card.id];
    setOpened(next);
    if (next.length < 2) return;

    const usedMoves = moves + 1;
    setMoves(usedMoves);
    const first = cards.find((item) => item.id === next[0])!;
    if (first.item.id === card.item.id) {
      const found = [...matched, card.item.id];
      setMatched(found);
      setOpened([]);
      if (found.length === pairs) finish(true, usedMoves, found.length);
      else if (usedMoves >= level.moveLimit) finish(false, usedMoves, found.length);
      return;
    }
    if (usedMoves >= level.moveLimit) { finish(false, usedMoves, matched.length); return; }
    timer.current = window.setTimeout(() => setOpened([]), 750);
  }

  if (stage === "setup") {
    return (
      <main className="screen pink">
        <GameTop href="/play/memory" />
        <h1 className="big-title">Pick your cards</h1>
        <div className="theme-list">
          {THEMES.map((theme) => (
            <button key={theme.id} type="button" aria-pressed={theme.id === themeId} onClick={() => setThemeId(theme.id)}>
              <span aria-hidden="true">{theme.icon}</span>{theme.name}
            </button>
          ))}
        </div>
        <Choice label="How many pairs?" value={pairs} onChange={setPairs} options={LEVELS.map((item) => ({ value: item.pairs, label: `${item.label}, ${item.pairs}` }))} />
        <button type="button" className="btn" onClick={start}>Start playing</button>
      </main>
    );
  }

  if (stage === "finished") {
    return (
      <RoundOver title={result.won ? "All matched!" : "Out of moves"} note={result.note} celebrate={result.won} art="memory" earned={result.earned}>
        <button type="button" className="btn" onClick={start}>Play again</button>
        <button type="button" className="btn soft" onClick={() => setStage("setup")}>Change cards</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  return (
    <main className="screen pink pale">
      <GameTop href="/play/memory"><div className="time-left">{formatTime(seconds)}</div></GameTop>
      <div className="moves" role="status"><strong>{level.moveLimit - moves}</strong> {level.moveLimit - moves === 1 ? "move" : "moves"} left</div>
      <div className={`memory-board pairs-${pairs}`}>
        {cards.map((card) => {
          const found = matched.includes(card.item.id);
          const shown = found || opened.includes(card.id);
          return (
            <button key={card.id} type="button" className={`memory-card ${shown ? "up" : ""} ${found ? "found" : ""}`} aria-label={shown ? card.item.name : "Hidden card"} disabled={shown || opened.length === 2} onClick={() => flip(card)}>
              {shown && <MemoryFace item={card.item} />}
            </button>
          );
        })}
      </div>
    </main>
  );
}
