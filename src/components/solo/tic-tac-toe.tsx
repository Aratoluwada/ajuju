"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/art";
import Choice, { ROUND_CHOICES } from "@/components/ui/choice";
import GameTop from "@/components/ui/game-top";
import RoundOver from "@/components/ui/round-over";
import TicBoard, { Mark } from "@/components/ui/tic-board";
import LevelPicker from "@/components/ui/level-picker";
import { chooseMove, judge, otherMark, type TicCells, type TicMark } from "@/lib/games/computer-player";
import { lastLevel, rememberLevel, type Level } from "@/lib/games/levels";
import { recordGame, usePlayer } from "@/lib/player";
import { useSoundWhen } from "@/lib/sound";
import GameMusic from "@/components/ui/game-music";

const EMPTY: TicCells = Array(9).fill(null);
const NO_SCORE = { X: 0, O: 0, draw: 0 };

export default function SoloTicTacToe({ mode }: { mode: "computer" | "two" }) {
  const { avatar } = usePlayer();
  const [level, setLevel] = useState<Level>(lastLevel);
  const [mine, setMine] = useState<TicMark>("X");
  const [rounds, setRounds] = useState(3);
  const [stage, setStage] = useState<"setup" | "playing" | "finished">("setup");
  const [board, setBoard] = useState<TicCells>(EMPTY);
  const [turn, setTurn] = useState<TicMark>("X");
  const [last, setLast] = useState<number | null>(null);
  const [score, setScore] = useState(NO_SCORE);
  const [earned, setEarned] = useState<string[]>([]);

  const result = useMemo(() => judge(board), [board]);
  const computer = mode === "computer" ? otherMark(mine) : null;
  const computerTurn = stage === "playing" && computer !== null && !result && turn === computer;
  const played = score.X + score.O + score.draw;
  const lastRound = rounds > 0 && played >= rounds;
  const names = mode === "computer" ? { [mine]: "You", [otherMark(mine)]: "Computer" } as Record<TicMark, string> : { X: "Pink X", O: "Blue O" };

  useSoundWhen(stage === "playing" && result && (result.winner === "draw" ? "draw" : computer === result.winner ? "wrong" : "right"), played);

  function place(cell: number, mark: TicMark) {
    if (board[cell] || result) return;
    const next = board.map((old, i) => (i === cell ? mark : old));
    setBoard(next);
    setLast(cell);
    setTurn(otherMark(mark));
    const ended = judge(next);
    if (!ended) return;
    setScore((old) => ({ ...old, [ended.winner]: old[ended.winner] + 1 }));
    // On a shared phone we can't tell which player this is, so nobody gets the win.
    const won = recordGame({ game: "tic", won: mode === "computer" && ended.winner === mine });
    if (won.length) setEarned((old) => [...old, ...won]);
  }

  useEffect(() => {
    if (!computerTurn || !computer) return;
    const timer = window.setTimeout(() => place(chooseMove(board, computer, level), computer), 520);
    return () => window.clearTimeout(timer);
    // `place` only reads values that are already listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computerTurn, computer, board, level]);

  function newRound() {
    setBoard(EMPTY);
    // X and O take turns to start.
    setTurn(played % 2 ? "O" : "X");
    setLast(null);
  }

  function newMatch() {
    rememberLevel(level);
    setBoard(EMPTY);
    setTurn("X");
    setLast(null);
    setScore(NO_SCORE);
    setEarned([]);
    setStage("playing");
  }

  if (stage === "setup") {
    return (
      <main className="screen yellow">
        <GameTop href="/play/tic" />
        <h1 className="big-title">{mode === "computer" ? "You against the computer" : "Two players, one phone"}</h1>
        <div className="setup">
          {mode === "computer" && <>
            <LevelPicker value={level} onChange={setLevel} note={level === 5 ? "It never loses" : "How well the computer plays"} />
            <Choice label="You are" value={mine} onChange={setMine} options={[{ value: "X", label: "X, go first" }, { value: "O", label: "O, go second" }]} />
          </>}
          <Choice label="Rounds" value={rounds} onChange={setRounds} options={ROUND_CHOICES} />
        </div>
        <button type="button" className="btn" onClick={newMatch}>Start playing</button>
      </main>
    );
  }

  if (stage === "finished") {
    const winner = score.X === score.O ? null : score.X > score.O ? "X" : "O";
    const iWon = mode === "computer" && winner === mine;
    const title = !winner ? "It's a draw" : mode === "computer" ? (iWon ? "You win!" : "Computer wins") : `${names[winner]} wins!`;
    return (
      <RoundOver title={title} note={`${names.X} ${score.X}, ${names.O} ${score.O}${score.draw ? `, ${score.draw} drawn` : ""}`} celebrate={mode === "two" ? winner !== null : iWon} art="tic" earned={earned}>
        <button type="button" className="btn" onClick={newMatch}>Play again</button>
        <button type="button" className="btn soft" onClick={() => setStage("setup")}>Change settings</button>
        <Link href="/" className="btn plain">Back to games</Link>
      </RoundOver>
    );
  }

  const heading = result
    ? result.winner === "draw" ? "It's a draw" : names[result.winner] === "You" ? "You win!" : `${names[result.winner]} wins`
    : names[turn] === "You" ? "Your turn" : computerTurn ? "Thinking" : `${names[turn]}'s turn`;

  return (
    <main className="screen pink">
      <GameMusic />
      <GameTop href="/play/tic">{rounds > 0 && <div className="time-left">{Math.min(result ? played : played + 1, rounds)} of {rounds}</div>}</GameTop>
      <div className="versus">
        {(["X", "O"] as const).map((mark) => (
          <div key={mark} className={!result && turn === mark ? "on" : ""}>
            {names[mark] === "You" ? <Avatar id={avatar} size={48} /> : <span className="versus-mark"><Mark mark={mark} /></span>}
            <span><strong>{names[mark]}</strong><small>{score[mark]} {score[mark] === 1 ? "win" : "wins"}</small></span>
          </div>
        ))}
      </div>
      <h1 className="turn" role="status">{heading}</h1>
      <TicBoard board={board} line={result?.line} last={last} locked={Boolean(result) || computerTurn} onPlay={(cell) => place(cell, turn)} />
      <div className="under-board">
        {result
          ? <button type="button" className="btn" onClick={lastRound ? () => setStage("finished") : newRound}>{lastRound ? "See the result" : "Next round"}</button>
          : <p>{mode === "computer" ? `You are the ${mine === "X" ? "pink X" : "blue O"}` : "Pass the phone after each turn"}</p>}
        {rounds === 0 && result && <button type="button" className="btn soft" onClick={() => setStage("finished")}>Finish</button>}
      </div>
    </main>
  );
}
