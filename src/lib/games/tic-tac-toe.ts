export type TicTacToeMark = "X" | "O";
export type TicTacToeStatus = "active" | "finished";

export type TicTacToeState = {
  playerXId: string;
  playerOId: string;
  board: Array<TicTacToeMark | null>;
  currentPlayerId: string;
  moveCount: number;
  status: TicTacToeStatus;
  winnerId: string | null;
  deadlineAt: string;
};

export type TicTacToeMoveResult =
  | { ok: true; state: TicTacToeState; outcome: "continue" | "win" | "draw" }
  | {
      ok: false;
      reason: "game_finished" | "not_your_turn" | "invalid_cell" | "cell_occupied";
    };

const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

export function createTicTacToeState(
  playerXId: string,
  playerOId: string,
  firstDeadlineAt: string,
): TicTacToeState {
  if (!playerXId || !playerOId || playerXId === playerOId) {
    throw new Error("Tic Tac Toe requires two distinct players.");
  }

  return {
    playerXId,
    playerOId,
    board: Array<TicTacToeMark | null>(9).fill(null),
    currentPlayerId: playerXId,
    moveCount: 0,
    status: "active",
    winnerId: null,
    deadlineAt: firstDeadlineAt,
  };
}

export function applyTicTacToeMove(
  state: TicTacToeState,
  playerId: string,
  cellIndex: number,
  nextDeadlineAt: string,
): TicTacToeMoveResult {
  if (state.status !== "active") {
    return { ok: false, reason: "game_finished" };
  }

  if (playerId !== state.currentPlayerId) {
    return { ok: false, reason: "not_your_turn" };
  }

  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
    return { ok: false, reason: "invalid_cell" };
  }

  if (state.board[cellIndex] !== null) {
    return { ok: false, reason: "cell_occupied" };
  }

  const mark: TicTacToeMark = playerId === state.playerXId ? "X" : "O";
  const board = [...state.board];
  board[cellIndex] = mark;

  const winningLine = WINNING_LINES.some(([a, b, c]) => {
    return board[a] === mark && board[b] === mark && board[c] === mark;
  });

  if (winningLine) {
    return {
      ok: true,
      outcome: "win",
      state: {
        ...state,
        board,
        moveCount: state.moveCount + 1,
        status: "finished",
        winnerId: playerId,
      },
    };
  }

  if (board.every((cell) => cell !== null)) {
    return {
      ok: true,
      outcome: "draw",
      state: {
        ...state,
        board,
        moveCount: state.moveCount + 1,
        status: "finished",
        winnerId: null,
      },
    };
  }

  return {
    ok: true,
    outcome: "continue",
    state: {
      ...state,
      board,
      currentPlayerId:
        playerId === state.playerXId ? state.playerOId : state.playerXId,
      moveCount: state.moveCount + 1,
      deadlineAt: nextDeadlineAt,
    },
  };
}
