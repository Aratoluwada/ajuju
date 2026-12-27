import type { Level } from "./levels";

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export type TicMark = "X" | "O";
export type TicCells = (TicMark | null)[];
/** How often the computer plays its best move, from very easy to very hard. */
const CARE: Record<Level, number> = { 1: 0, 2: 0.4, 3: 0.65, 4: 0.88, 5: 1 };

export const otherMark = (mark: TicMark): TicMark => (mark === "X" ? "O" : "X");

/** Null while the game is still going. */
export function judge(board: TicCells): { winner: TicMark | "draw"; line: number[] } | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) return { winner: mark, line };
  }
  return board.every(Boolean) ? { winner: "draw", line: [] } : null;
}

const place = (board: TicCells, cell: number, mark: TicMark) => board.map((old, i) => (i === cell ? mark : old));
const open = (board: TicCells) => board.flatMap((cell, i) => (cell ? [] : [i]));

/** Scores a position by playing every possible ending. Quick wins score highest. */
function minimax(board: TicCells, turn: TicMark, me: TicMark, depth: number): number {
  const result = judge(board);
  if (result) return result.winner === me ? 10 - depth : result.winner === "draw" ? 0 : depth - 10;
  const scores = open(board).map((cell) => minimax(place(board, cell, turn), otherMark(turn), me, depth + 1));
  return turn === me ? Math.max(...scores) : Math.min(...scores);
}

export function chooseMove(board: TicCells, mark: TicMark, level: Level): number {
  const cells = open(board);
  const pick = (from: number[]) => from[Math.floor(Math.random() * from.length)];
  if (Math.random() >= CARE[level]) return pick(cells);
  const scored = cells.map((cell) => ({ cell, score: minimax(place(board, cell, mark), otherMark(mark), mark, 1) }));
  const best = Math.max(...scored.map(({ score }) => score));
  return pick(scored.filter(({ score }) => score === best).map(({ cell }) => cell));
}
