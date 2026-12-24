export type GameMode = "solo" | "computer" | "two" | "friends";

export type CatalogueGame = {
  id: string;
  name: string;
  tag: string;
  icon: string;
  tone: string;
  desc: string;
  extra?: boolean;
  /** The game's name in the database. Set for games that can be played in a room. */
  roomKey?: string;
  modes: { mode: GameMode; icon: string; title: string; note: string }[];
};

const solo = (note: string): CatalogueGame["modes"] => [{ mode: "solo", icon: "🧩", title: "Start playing", note }];

/** Only list modes that really work. Add "friends" and a roomKey once a game has online rules. */
export const GAMES: CatalogueGame[] = [
  { id: "football_trivia", name: "Football Trivia", tag: "THE BEAUTIFUL GAME", icon: "⚽", tone: "mint", desc: "Test your knowledge of clubs, players and football history.", extra: true, modes: solo("Pick a category and answer up to 10 questions.") },
  { id: "memory", name: "Memory Match", tag: "MEMORY", icon: "▦", tone: "lilac", desc: "Flip, remember, and find every pair.", modes: solo("Beat your personal best before you run out of moves.") },
  { id: "tic", roomKey: "tic_tac_toe", name: "Tic-Tac-Toe", tag: "STRATEGY", icon: "×", tone: "coral", desc: "Three in a row. Simple to learn, harder to master.", modes: [
    { mode: "computer", icon: "🤖", title: "Vs computer", note: "Play an easy or unbeatable computer." },
    { mode: "two", icon: "👥", title: "Two players", note: "Take turns on this device." },
    { mode: "friends", icon: "👯", title: "Play with friends", note: "Send a link and play on your own phones." },
  ] },
  { id: "rps", name: "Rock Paper Scissors", tag: "QUICK PLAY", icon: "✊", tone: "mint", desc: "Make your pick and see who wins.", modes: [
    { mode: "computer", icon: "🤖", title: "Vs computer", note: "Pick your rounds and beat the computer." },
  ] },
  { id: "flags", name: "Flag Rush", tag: "GEOGRAPHY", icon: "⚑", tone: "sky", desc: "Recognise the flag before the clock runs out.", modes: solo("10 flags, 15 seconds each.") },
  { id: "capital", name: "Capital Clash", tag: "GEOGRAPHY", icon: "⌖", tone: "butter", desc: "Match countries with their capitals.", modes: solo("10 capitals, 15 seconds each.") },
  { id: "trivia", name: "Topic Trivia", tag: "TRIVIA", icon: "?", tone: "pink", desc: "Choose a topic and test what you know.", modes: solo("Pick a topic and answer 10 questions.") },
  { id: "word_guess", name: "Word Guess", tag: "WORD GAME", icon: "▤", tone: "lilac", desc: "Find the five-letter word in six tries.", extra: true, modes: solo("Solve the word in six tries.") },
];

export const getGame = (id: string) => GAMES.find((game) => game.id === id);
export const getGameByRoomKey = (key: string) => GAMES.find((game) => game.roomKey === key);
