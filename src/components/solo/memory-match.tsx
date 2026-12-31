"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MemoryFace from "@/components/memory-face";
import OnlineMemoryMatch from "@/components/online/memory-match";
import GameTop from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import { getGame } from "@/lib/content/games";
import { MEMORY_THEMES as THEMES, type MatchItem } from "@/lib/content/memory-themes";
import { MEMORY_SIZES, lastLevel, type Level } from "@/lib/games/levels";
import { shuffle } from "@/lib/games/quiz";
import { recordGame, usePlayer } from "@/lib/player";
import type { MemoryState, Match } from "@/lib/rooms";
import { play, useGameMusic } from "@/lib/sound";
import { useSoloMatch } from "@/lib/use-solo-match";
import SoloSetup from "./setup";
import SoloPoints from "./solo-points";
import WhenFinished from "./when-finished";

type Card = { id: number; item: MatchItem };
type Best = { moves: number; seconds: number };
type Result = { won: boolean; note: string; points: number | undefined; earned: string[] };

const BEST_KEY = "ajuju-memory-best-v3";
const game = getGame("memory")!;

const makeCards = (themeId: string, pairs: number): Card[] => {
  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0];
  return shuffle(shuffle(theme.cards).slice(0, pairs).flatMap((item, index) => [{ id: index * 2, item }, { id: index * 2 + 1, item }]));
};
const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

function readBest(): Record<string, Best> {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || "{}"); } catch { return {}; }
}

/** Keeps the best result for these cards on this device, and says how this one compares. */
function compareBest(themeId: string, pairs: number, moves: number, seconds: number) {
  const all = readBest();
  const key = `${themeId}-${pairs}`;
  const old = all[key];
  const better = !old || moves < old.moves || (moves === old.moves && seconds < old.seconds);
  if (better) try { localStorage.setItem(BEST_KEY, JSON.stringify({ ...all, [key]: { moves, seconds } })); } catch { /* optional */ }
  return `${moves} moves in ${formatTime(seconds)}. ${!old ? "" : better ? "Your best yet!" : `Your best is ${old.moves} moves.`}`.trim();
}

export default function SoloMemoryMatch() {
  const router = useRouter();
  const { status } = usePlayer();
  const solo = useSoloMatch(game.roomKey);
  const [themeId, setThemeId] = useState("animals");
  const [level, setLevel] = useState<Level>(lastLevel);
  const [stage, setStage] = useState<"setup" | "checked" | "practice" | "finished">("setup");
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);
  const { pairs, moveLimit } = MEMORY_SIZES[level];

  function practise() {
    setRound((value) => value + 1);
    setStage("practice");
  }

  async function begin() {
    if (status !== "member") practise();
    else setStage(await solo.start(themeId, level) ? "checked" : "setup");
  }

  function finish(won: boolean, found: number, moves: number, seconds: number, points?: number, matchId?: string) {
    const note = won ? compareBest(themeId, pairs, moves, seconds) : `You found ${found} of ${pairs} pairs.`;
    setResult({ won, note, points, earned: recordGame({ game: game.id, won, level }, matchId) });
    setStage("finished");
  }

  if (stage === "setup") {
    return (
      <SoloSetup game={game} title="Pick your cards" level={level} onLevel={setLevel} note={`${pairs} pairs, ${moveLimit} moves`} busy={solo.busy || status === "loading"} error={solo.error} onStart={begin} onPractise={practise}>
        <div className="theme-list">
          {THEMES.map((theme) => (
            <button key={theme.id} type="button" aria-pressed={theme.id === themeId} onClick={() => setThemeId(theme.id)}>
              <span aria-hidden="true">{theme.icon}</span>{theme.name}
            </button>
          ))}
        </div>
      </SoloSetup>
    );
  }

  if (stage === "finished" && result) {
    return (
      <RoundOver title={result.won ? "All matched!" : "Out of moves"} note={result.note} celebrate={result.won} art="memory" earned={result.earned} points={<SoloPoints points={result.points} deserved={result.won} />}>
        <button type="button" className="btn" disabled={solo.busy} onClick={begin}>{solo.busy ? "Getting ready" : "Play again"}</button>
        <button type="button" className="btn soft" onClick={() => setStage("setup")}>Change cards or level</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  if (stage === "practice") return <LocalMemory key={round} themeId={themeId} level={level} onFinish={finish} />;

  const match = solo.match as Match<MemoryState> | null;
  if (!match) return null;
  const { state } = match;
  const found = state.scores[solo.me] ?? 0;
  return (
    <main className="screen board pink pale">
      <OnlineMemoryMatch key={match.id} match={match} me={solo.me} clockOffset={solo.clockOffset} onMove={solo.move} onLeave={() => router.push(`/play/${game.id}`)} />
      {solo.error && <p className="error" role="alert">{solo.error}</p>}
      {match.status === "finished" && <WhenFinished id={match.id} delay={900} onDone={() => finish(found === pairs, found, state.moves[solo.me] ?? 0, match.seconds ?? 0, state.points?.[solo.me], match.id)} />}
    </main>
  );
}

type LocalProps = { themeId: string; level: Level; onFinish: (won: boolean, found: number, moves: number, seconds: number) => void };

/** Cards kept on this device, for guests. */
function LocalMemory({ themeId, level, onFinish }: LocalProps) {
  const { pairs, moveLimit } = MEMORY_SIZES[level];
  const [cards] = useState<Card[]>(() => makeCards(themeId, pairs));
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useGameMusic();
  const running = moves > 0 || opened.length > 0;

  useEffect(() => {
    if (!running) return;
    // The clock pauses while the player is in another tab or app.
    const clock = window.setInterval(() => { if (!document.hidden) setSeconds((value) => value + 1); }, 1000);
    return () => window.clearInterval(clock);
  }, [running]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const finish = (won: boolean, usedMoves: number, found: number) => {
    timer.current = window.setTimeout(() => onFinish(won, found, usedMoves, seconds), 900);
  };

  function flip(card: Card) {
    if (opened.length === 2 || opened.includes(card.id) || matched.includes(card.item.id) || matched.length === pairs || moves >= moveLimit) return;
    const next = [...opened, card.id];
    play("flip");
    setOpened(next);
    if (next.length < 2) return;

    const usedMoves = moves + 1;
    setMoves(usedMoves);
    const first = cards.find((item) => item.id === next[0])!;
    if (first.item.id === card.item.id) {
      const found = [...matched, card.item.id];
      play("match");
      setMatched(found);
      setOpened([]);
      if (found.length === pairs) finish(true, usedMoves, found.length);
      else if (usedMoves >= moveLimit) finish(false, usedMoves, found.length);
      return;
    }
    play("miss");
    if (usedMoves >= moveLimit) { finish(false, usedMoves, matched.length); return; }
    timer.current = window.setTimeout(() => setOpened([]), 750);
  }

  return (
    <main className="screen pink pale">
      <GameTop href="/play/memory"><div className="time-left">{formatTime(seconds)}</div></GameTop>
      <div className="moves" role="status"><strong>{moveLimit - moves}</strong> {moveLimit - moves === 1 ? "move" : "moves"} left</div>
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
