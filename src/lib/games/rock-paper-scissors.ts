export type RpsPick = "rock" | "paper" | "scissors";
export type RpsMatchStatus = "active" | "finished";

export type RpsRoundResult = {
  round: number;
  picks: Record<string, RpsPick>;
  winnerId: string | null;
};

export type RpsMatchState = {
  playerIds: [string, string];
  bestOf: 3 | 5 | 10;
  winsNeeded: number;
  wins: Record<string, number>;
  roundNumber: number;
  picks: Partial<Record<string, RpsPick>>;
  history: RpsRoundResult[];
  status: RpsMatchStatus;
  winnerId: string | null;
};

export type RpsPublicState = {
  playerIds: [string, string];
  bestOf: 3 | 5 | 10;
  wins: Record<string, number>;
  roundNumber: number;
  submitted: Record<string, boolean>;
  status: RpsMatchStatus;
  winnerId: string | null;
  lastRound: RpsRoundResult | null;
};

export type RpsPickResult =
  | { ok: true; state: RpsMatchState; roundResolved: boolean }
  | {
      ok: false;
      reason:
        | "game_finished"
        | "not_a_player"
        | "invalid_pick"
        | "pick_already_locked";
    };

export function createRpsMatch(
  playerIds: [string, string],
  bestOf: 3 | 5 | 10,
): RpsMatchState {
  if (!playerIds[0] || !playerIds[1] || playerIds[0] === playerIds[1]) {
    throw new Error("Rock Paper Scissors requires two distinct players.");
  }

  return {
    playerIds,
    bestOf,
    winsNeeded: Math.floor(bestOf / 2) + 1,
    wins: { [playerIds[0]]: 0, [playerIds[1]]: 0 },
    roundNumber: 1,
    picks: {},
    history: [],
    status: "active",
    winnerId: null,
  };
}

function winnerOfRound(
  firstPick: RpsPick,
  secondPick: RpsPick,
): 0 | 1 | null {
  if (firstPick === secondPick) return null;

  if (
    (firstPick === "rock" && secondPick === "scissors") ||
    (firstPick === "paper" && secondPick === "rock") ||
    (firstPick === "scissors" && secondPick === "paper")
  ) {
    return 0;
  }

  return 1;
}

/**
 * Picks remain in private authoritative state until both players have locked in.
 * Only then is the round resolved and the picks safe to reveal together.
 */
export function submitRpsPick(
  state: RpsMatchState,
  playerId: string,
  pick: RpsPick,
): RpsPickResult {
  if (state.status !== "active") {
    return { ok: false, reason: "game_finished" };
  }

  if (!state.playerIds.includes(playerId)) {
    return { ok: false, reason: "not_a_player" };
  }

  if (pick !== "rock" && pick !== "paper" && pick !== "scissors") {
    return { ok: false, reason: "invalid_pick" };
  }

  if (state.picks[playerId]) {
    return { ok: false, reason: "pick_already_locked" };
  }

  const picks = { ...state.picks, [playerId]: pick };
  const [firstPlayerId, secondPlayerId] = state.playerIds;

  if (!picks[firstPlayerId] || !picks[secondPlayerId]) {
    return {
      ok: true,
      state: { ...state, picks },
      roundResolved: false,
    };
  }

  const firstPick = picks[firstPlayerId];
  const secondPick = picks[secondPlayerId];

  if (!firstPick || !secondPick) {
    return { ok: true, state: { ...state, picks }, roundResolved: false };
  }

  const roundWinnerIndex = winnerOfRound(firstPick, secondPick);
  const roundWinnerId =
    roundWinnerIndex === null
      ? null
      : state.playerIds[roundWinnerIndex];

  const wins = { ...state.wins };
  if (roundWinnerId) wins[roundWinnerId] += 1;

  const history = [
    ...state.history,
    {
      round: state.roundNumber,
      picks: { [firstPlayerId]: firstPick, [secondPlayerId]: secondPick },
      winnerId: roundWinnerId,
    },
  ];

  const matchWinnerId = state.playerIds.find(
    (id) => wins[id] >= state.winsNeeded,
  ) ?? null;
  const reachedFinalRound = state.roundNumber >= state.bestOf;
  const status: RpsMatchStatus =
    matchWinnerId || reachedFinalRound ? "finished" : "active";

  return {
    ok: true,
    roundResolved: true,
    state: {
      ...state,
      wins,
      history,
      roundNumber: state.roundNumber + 1,
      picks: {},
      status,
      winnerId: matchWinnerId,
    },
  };
}

export function toRpsPublicState(state: RpsMatchState): RpsPublicState {
  const lastRound = state.history[state.history.length - 1] ?? null;

  return {
    playerIds: state.playerIds,
    bestOf: state.bestOf,
    wins: state.wins,
    roundNumber: state.roundNumber,
    submitted: {
      [state.playerIds[0]]: Boolean(state.picks[state.playerIds[0]]),
      [state.playerIds[1]]: Boolean(state.picks[state.playerIds[1]]),
    },
    status: state.status,
    winnerId: state.winnerId,
    lastRound,
  };
}
