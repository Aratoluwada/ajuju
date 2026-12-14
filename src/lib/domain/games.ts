export type MultiplayerMode = "turn" | "race" | "live" | "knockout";

export type GameKey =
  | "memory_match"
  | "tic_tac_toe"
  | "rock_paper_scissors"
  | "flag_rush"
  | "capital_clash"
  | "topic_trivia"
  | "word_guess"
  | "football_trivia";

export type GameDefinition = {
  key: GameKey;
  name: string;
  mode: MultiplayerMode;
  minPlayers: number;
  maxPlayers: number;
  phase: 1;
};

export const PHASE_ONE_GAMES = [
  {
    key: "memory_match",
    name: "Memory Match",
    mode: "race",
    minPlayers: 2,
    maxPlayers: 8,
    phase: 1,
  },
  {
    key: "tic_tac_toe",
    name: "Tic Tac Toe",
    mode: "turn",
    minPlayers: 2,
    maxPlayers: 2,
    phase: 1,
  },
  {
    key: "rock_paper_scissors",
    name: "Rock Paper Scissors",
    mode: "live",
    minPlayers: 2,
    maxPlayers: 8,
    phase: 1,
  },
  {
    key: "flag_rush",
    name: "Flag Rush",
    mode: "live",
    minPlayers: 2,
    maxPlayers: 8,
    phase: 1,
  },
  {
    key: "capital_clash",
    name: "Capital Clash",
    mode: "live",
    minPlayers: 2,
    maxPlayers: 8,
    phase: 1,
  },
  {
    key: "topic_trivia",
    name: "Topic Trivia",
    mode: "live",
    minPlayers: 2,
    maxPlayers: 8,
    phase: 1,
  },
  {
    key: "football_trivia",
    name: "Football Trivia",
    mode: "live",
    minPlayers: 1,
    maxPlayers: 8,
    phase: 1,
  },
  {
    key: "word_guess",
    name: "Word Guess",
    mode: "turn",
    minPlayers: 2,
    maxPlayers: 8,
    phase: 1,
  },
] as const satisfies readonly GameDefinition[];

export const LATER_PHASE_GAME_MODES = {
  higher_or_lower: "knockout",
  pin_the_country: "live",
} as const satisfies Record<string, MultiplayerMode>;

export function getPhaseOneGame(key: string) {
  return PHASE_ONE_GAMES.find((game) => game.key === key);
}
