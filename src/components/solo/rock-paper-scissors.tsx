"use client";

import { useState } from "react";
import Link from "next/link";
import { Sticker } from "@/components/ui/art";
import Choice, { ROUND_CHOICES } from "@/components/ui/choice";
import GameTop from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import { recordGame } from "@/lib/player";
import { play, useSoundWhen } from "@/lib/sound";
import GameMusic from "@/components/ui/game-music";

const MOVES = [
  { id: "rock", name: "Rock", beats: "scissors" },
  { id: "paper", name: "Paper", beats: "rock" },
  { id: "scissors", name: "Scissors", beats: "paper" },
] as const;
type Move = (typeof MOVES)[number];
type Outcome = "you" | "computer" | "draw";

const randomMove = () => MOVES[Math.floor(Math.random() * MOVES.length)];
const NO_SCORE = { you: 0, computer: 0, draw: 0 };

export default function SoloRockPaperScissors() {
  const [rounds, setRounds] = useState(5);
  const [stage, setStage] = useState<"setup" | "playing" | "finished">("setup");
  const [score, setScore] = useState(NO_SCORE);
  const [last, setLast] = useState<{ you: Move; computer: Move; outcome: Outcome } | null>(null);
  const [earned, setEarned] = useState<string[]>([]);
  const played = score.you + score.computer + score.draw;
  const over = rounds > 0 && played >= rounds;

  useSoundWhen(stage === "playing" && last && (last.outcome === "you" ? "right" : last.outcome === "computer" ? "wrong" : "draw"), played);

  function start() {
    setScore(NO_SCORE);
    setLast(null);
    setEarned([]);
    setStage("playing");
  }

  function pick(you: Move) {
    if (over) return;
    play("pick");
    const computer = randomMove();
    const outcome: Outcome = you.id === computer.id ? "draw" : you.beats === computer.id ? "you" : "computer";
    setLast({ you, computer, outcome });
    setScore({ ...score, [outcome]: score[outcome] + 1 });
  }

  function finish() {
    setEarned(recordGame({ game: "rps", won: score.you > score.computer }));
    setStage("finished");
  }

  if (stage === "setup") {
    return (
      <main className="screen green">
        <GameTop href="/play/rps" />
        <h1 className="big-title">Rock, paper or scissors?</h1>
        <div className="rps-trio" aria-hidden="true"><Sticker art="rock" size={112} tilt={-6} /><Sticker art="paper" size={112} tilt={4} /><Sticker art="scissors" size={112} /></div>
        <div className="setup"><Choice label="Rounds" value={rounds} onChange={setRounds} options={ROUND_CHOICES} /></div>
        <button type="button" className="btn" onClick={start}>Start playing</button>
      </main>
    );
  }

  if (stage === "finished") {
    const won = score.you > score.computer;
    return (
      <RoundOver title={won ? "You win!" : score.you === score.computer ? "It's a draw" : "Computer wins"} note={`You ${score.you}, computer ${score.computer}${score.draw ? `, ${score.draw} drawn` : ""}`} celebrate={won} art="rps" earned={earned}>
        <button type="button" className="btn" onClick={start}>Play again</button>
        <button type="button" className="btn soft" onClick={() => setStage("setup")}>Change rounds</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  return (
    <main className="screen green pale">
      <GameMusic />
      <GameTop href="/play/rps">{rounds > 0 && <div className="time-left">{over ? rounds : played + 1} of {rounds}</div>}</GameTop>
      <div className="scoreline"><div><small>You</small><strong>{score.you}</strong></div><div><small>Computer</small><strong>{score.computer}</strong></div></div>
      <div className="showdown" role="status">
        {last ? <>
          <div className={last.outcome === "you" ? "won" : ""}><Sticker key={`you-${played}`} art={last.you.id} size={116} tilt={-6} label={last.you.name} /></div>
          <div className={last.outcome === "computer" ? "won" : ""}><Sticker key={`cpu-${played}`} art={last.computer.id} size={116} tilt={6} label={last.computer.name} /></div>
          <h1>{last.outcome === "draw" ? "Same pick" : last.outcome === "you" ? "You win this one" : "Computer wins this one"}</h1>
        </> : <h1>Make your pick</h1>}
      </div>
      {over
        ? <button type="button" className="btn" onClick={finish}>See the result</button>
        : <>
          <div className="picks">{MOVES.map((move) => <button key={move.id} type="button" onClick={() => pick(move)}><Sticker art={move.id} size={66} />{move.name}</button>)}</div>
          {rounds === 0 && played > 0 && <button type="button" className="btn soft" onClick={finish}>Finish</button>}
        </>}
    </main>
  );
}
