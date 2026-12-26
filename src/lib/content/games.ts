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
const GROUP = "For 2 to 8 players";

export const GAMES: CatalogueGame[] = [
  { id: "flags", roomKey: "flag_rush", name: "Flag Rush", sticker: "flag", tone: "blue", players: GROUP, how: "Name 10 flags, 15 seconds each.", modes: alone("Beat your best score") },
  { id: "memory", roomKey: "memory_match", name: "Memory Match", sticker: "memory", tone: "pink", players: GROUP, how: "Flip the cards and find every pair.", modes: alone("Finish before you run out of moves") },
  { id: "tic", roomKey: "tic_tac_toe", name: "Tic-Tac-Toe", sticker: "tic", tone: "yellow", players: "For 2 players", how: "Get three in a row before they do.", modes: [
    { mode: "computer", title: "Beat the computer", note: "Easy or unbeatable" },
    { mode: "two", title: "Two players", note: "Take turns on this phone" },
  ] },
  { id: "rps", roomKey: "rock_paper_scissors", name: "Rock Paper Scissors", sticker: "rps", tone: "green", players: GROUP, how: "Rock beats scissors, scissors beat paper, paper beats rock.", modes: [
    { mode: "computer", title: "Beat the computer", note: "Pick how many rounds" },
  ] },
  { id: "capital", roomKey: "capital_clash", name: "Capital Clash", sticker: "capital", tone: "pink", players: GROUP, how: "Name 10 capital cities, 15 seconds each.", modes: alone("Beat your best score") },
  { id: "trivia", roomKey: "topic_trivia", name: "Topic Trivia", sticker: "trivia", tone: "blue", players: GROUP, how: "Pick a topic and answer 10 questions.", modes: alone("Six topics to choose from") },
  { id: "football_trivia", roomKey: "football_trivia", name: "Football Trivia", sticker: "football", tone: "green", players: GROUP, how: "Show how much ball you know.", modes: alone("10 questions, no clock") },
  { id: "word_guess", roomKey: "word_guess", name: "Word Guess", sticker: "word", tone: "yellow", players: GROUP, how: "Find the five-letter word in six tries.", modes: alone("A new word every time") },
];

export const getGame = (id: string) => GAMES.find((game) => game.id === id);
export const getGameByRoomKey = (key: string) => GAMES.find((game) => game.roomKey === key);
