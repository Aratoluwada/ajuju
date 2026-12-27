import { GAMES } from "@/lib/content/games";
import type { GameEvent, Progress } from "@/lib/player";

export type StickerReward = {
  id: string;
  /** The drawing in public/art/stickers. */
  art: string;
  name: string;
  /** Finishes the sentence "To win it, …". */
  how: string;
  earned: (event: GameEvent, progress: Progress) => boolean;
};

const quiz = (game: string) => (event: GameEvent) => event.game === game && !event.online && (event.score ?? 0) >= 8;

export const STICKERS: StickerReward[] = [
  { id: "flag", art: "flag", name: "Flag bearer", how: "get 8 or more in Flag Rush", earned: quiz("flags") },
  { id: "football", art: "football", name: "Baller", how: "get 8 or more in Football Trivia", earned: quiz("football_trivia") },
  { id: "capital", art: "capital", name: "Globetrotter", how: "get 8 or more in Capital Clash", earned: quiz("capital") },
  { id: "brain", art: "brain", name: "Big brain", how: "get 8 or more in Topic Trivia", earned: quiz("trivia") },
  { id: "word", art: "word", name: "Wordsmith", how: "solve a Word Guess", earned: (event) => event.game === "word_guess" && event.won },
  { id: "tic", art: "tic", name: "Three in a row", how: "win a game of Tic-Tac-Toe", earned: (event) => event.game === "tic" && event.won },
  { id: "memory", art: "memory", name: "Never forgets", how: "find every pair in Memory Match", earned: (event) => event.game === "memory" && event.won },
  { id: "rps", art: "rps", name: "Rock star", how: "win a match of Rock Paper Scissors", earned: (event) => event.game === "rps" && event.won },
  { id: "sun", art: "sun", name: "Bright spark", how: "get the question of the day right", earned: (event) => event.game === "daily" && event.won },
  { id: "drum", art: "drum", name: "Talking drum", how: "finish a game with friends", earned: (event) => Boolean(event.online) },
  { id: "crown", art: "crown", name: "Champion", how: "win a game with friends", earned: (event) => Boolean(event.online) && event.won },
  { id: "heart", art: "heart", name: "Ajuju love", how: "play all eight games", earned: (_, progress) => GAMES.every((game) => progress.played.includes(game.id)) },
];

export const getSticker = (id: string) => STICKERS.find((sticker) => sticker.id === id);
