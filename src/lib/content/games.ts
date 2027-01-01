export type GameMode = "solo" | "computer" | "two" | "friends";
export type Tone = "blue" | "pink" | "yellow" | "green";

export type CatalogueGame = {
  id: string;
  /** The game's name in the database. */
  roomKey: string;
  name: string;
  /** The drawing in public/art/stickers. */
  sticker: string;
  tone: Tone;
  /** One short line on the game's page. */
  how: string;
  players: string;
  /** Ways to play on this device. Every game can also be played with friends. */
  modes: { mode: Exclude<GameMode, "friends">; title: string; note: string }[];
};

const alone = (note: string): CatalogueGame["modes"] => [{ mode: "solo", title: "Just me", note }];
/** Seconds for a race, which is how these games start unless someone changes it. */
export const DEFAULT_RACE = 30;
/** Players' own questions can be long, so they keep a time for each one. */
const RACED = ["flag_rush", "capital_clash", "topic_trivia", "football_trivia"];
export const defaultRace = (roomKey: string) => (RACED.includes(roomKey) ? DEFAULT_RACE : 0);

const QUIZ = "Five levels, or race the clock";
const FIVE_LEVELS = "Pick from five levels";
const GROUP = "For 2 to 8 players";

export const GAMES: CatalogueGame[] = [
  { id: "flags", roomKey: "flag_rush", name: "Flag Rush", sticker: "flag", tone: "blue", players: GROUP, how: "Name 10 flags before the time runs out.", modes: alone(QUIZ) },
  { id: "memory", roomKey: "memory_match", name: "Memory Match", sticker: "memory", tone: "pink", players: GROUP, how: "Flip the cards and find every pair.", modes: alone(FIVE_LEVELS) },
  { id: "tic", roomKey: "tic_tac_toe", name: "Tic-Tac-Toe", sticker: "tic", tone: "yellow", players: "For 2 players", how: "Get three in a row before they do.", modes: [
    { mode: "computer", title: "Beat the computer", note: FIVE_LEVELS },
    { mode: "two", title: "Two players", note: "Take turns on this phone" },
  ] },
  { id: "rps", roomKey: "rock_paper_scissors", name: "Rock Paper Scissors", sticker: "rps", tone: "green", players: GROUP, how: "Rock beats scissors, scissors beat paper, paper beats rock.", modes: [
    { mode: "computer", title: "Beat the computer", note: "Pick how many rounds" },
  ] },
  { id: "capital", roomKey: "capital_clash", name: "Capital Clash", sticker: "capital", tone: "pink", players: GROUP, how: "Name 10 capital cities before the time runs out.", modes: alone(QUIZ) },
  { id: "trivia", roomKey: "topic_trivia", name: "Topic Trivia", sticker: "trivia", tone: "blue", players: GROUP, how: "Pick a topic and answer 10 questions.", modes: alone(QUIZ) },
  { id: "football_trivia", roomKey: "football_trivia", name: "Football Trivia", sticker: "football", tone: "green", players: GROUP, how: "Show how much ball you know.", modes: alone(QUIZ) },
  { id: "word_guess", roomKey: "word_guess", name: "Word Guess", sticker: "word", tone: "yellow", players: GROUP, how: "Find the five-letter word in six tries.", modes: alone(FIVE_LEVELS) },
];

/** Playing your own questions with friends. It isn't in the main list of games. */
export const PACK_GAME: CatalogueGame = {
  id: "custom", roomKey: "custom_quiz", name: "Your questions", sticker: "pack", tone: "pink", players: GROUP, how: "Play a quiz you made yourself.", modes: [],
};

export const getGame = (id: string) => GAMES.find((game) => game.id === id);
export const getGameByRoomKey = (key: string) => [...GAMES, PACK_GAME].find((game) => game.roomKey === key);
