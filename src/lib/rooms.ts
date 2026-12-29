import { createClient } from "@/lib/supabase/client";

export type RoomMember = {
  userId: string;
  username: string;
  displayName: string;
  countryCode: string | null;
  avatar: number;
  isHost: boolean;
  isReady: boolean;
  isAway: boolean;
  /** Matches won in this room. */
  wins: number;
};

export type Match<State, Game extends string = string> = {
  id: string;
  game: Game;
  status: "active" | "finished";
  /** When the current turn or question ends. Null once the match has ended. */
  deadlineAt: string | null;
  /** How long it lasted, once it has ended. */
  seconds?: number | null;
  /** Goes up on every change to the match, including ones only you can see. */
  version: number;
  /** Everyone who started the match, even if they left. */
  names: Record<string, string>;
  avatars: Record<string, number>;
  state: State;
};

export type TicTacToeState = {
  players: string[];
  phase?: undefined;
  x: string;
  o: string;
  turn: string;
  board: ("X" | "O" | null)[];
  last: number | null;
  line: number[] | null;
  winner: string | null;
  points?: Record<string, number> | null;
  reason: "win" | "draw" | "timeout" | "left" | null;
};

/** What every game except Tic-Tac-Toe has in common. */
export type GroupState = {
  /** 1 to 5, or null for games without levels. */
  level?: number | null;
  /** True when someone is playing alone. */
  solo?: boolean;
  /** Leaderboard points by player, once the match has ended. */
  points?: Record<string, number> | null;
  players: string[];
  left: string[];
  option: string | null;
  phase: string;
  scores: Record<string, number>;
  standings: { userId: string; score: number; place: number; left: boolean }[] | null;
  tied: boolean;
  reason: "complete" | "timeout" | "left" | "moves" | null;
};

export type QuizState = GroupState & {
  phase: "question" | "reveal" | "finished";
  round: number;
  rounds: number;
  /** Time for each question. */
  seconds: number;
  question: { category: string; prompt: string; image: string | null; options: string[] };
  myPick: number | null;
  answered: string[];
  /** Only sent once the question has ended. */
  answer?: number;
  fact?: string;
  picks?: Record<string, number>;
};

/** All the questions at once, against one clock. */
export type RaceState = GroupState & {
  phase: "race" | "finished";
  /** Seconds for the whole race. */
  race: number;
  rounds: number;
  /** Answers and facts are only sent once the race has ended. */
  questions: { category: string; prompt: string; image: string | null; options: string[]; answer?: number; fact?: string }[];
  /** My answers so far, by question. */
  mine: Record<number, { choice: number; right: boolean }>;
  /** How many questions each player has answered. */
  progress: Record<string, number>;
};

export type RpsState = GroupState & {
  phase: "pick" | "reveal" | "finished";
  round: number;
  rounds: number;
  myPick: string | null;
  answered: string[];
  /** Only sent once the round has ended. */
  picks?: Record<string, string>;
  gains?: Record<string, number>;
};

export type MemoryState = GroupState & {
  phase: "race" | "finished";
  theme: string;
  cards: number;
  /** Card position to its place in the theme, for cards this player can see. */
  faces: Record<number, number>;
  board: { open: number | null; missed: number[] | null; found: number[] };
  moves: Record<string, number>;
  /** Moves allowed, when playing alone. */
  limit: number | null;
};

export type WordState = GroupState & {
  phase: "race" | "finished";
  guesses: { word: string; marks: string[] }[];
  rivals: Record<string, string[][]>;
  answer: string | null;
};

export type AnyMatch =
  | Match<TicTacToeState, "tic_tac_toe">
  | Match<RpsState, "rock_paper_scissors">
  | Match<MemoryState, "memory_match">
  | Match<WordState, "word_guess">
  | Match<QuizState | RaceState, "flag_rush" | "capital_clash" | "topic_trivia" | "football_trivia" | "custom_quiz">;

export type Room = {
  id: string;
  code: string;
  status: "lobby" | "active" | "finished" | "expired";
  game: string;
  /** The topic, theme or number of rounds, for games that have one. */
  option: string | null;
  /** 1 to 5, or null for games without levels. */
  level: number | null;
  /** Seconds for a race, 0 for timed questions, or null for games that can't be raced. */
  race: number | null;
  /** The name of the host's own questions, if the room is playing them. */
  pack: string | null;
  maxPlayers: number;
  /** Goes up on every change, so an older reply can be ignored. */
  version: number;
  me: string;
  serverNow: string;
  /** The match being played, or the last one that ended. */
  match: AnyMatch | null;
  members: RoomMember[];
};

/** An error whose message is written for players. */
export class RoomError extends Error {}

const GENERIC_ERROR = "Something went wrong. Check your connection and try again.";

export async function call<T>(name: string, args: Record<string, unknown>, retry = true): Promise<T> {
  const { data, error } = await createClient().rpc(name, args);
  if (!error) return data as T;
  // Two players swapping rooms at the same instant can clash. One retry is enough.
  if (error.code === "40P01" && retry) return call<T>(name, args, false);
  // P0001 and 28000 messages come from our own database functions.
  throw new RoomError(error.code === "P0001" || error.code === "28000" ? error.message : GENERIC_ERROR);
}

export const createRoom = (game: string) => call<Room>("create_room", { p_game: game });
export const getRoom = (code: string) => call<Room | null>("get_room", { p_code: code });
export const setReady = (code: string, ready: boolean) => call<Room>("set_ready", { p_code: code, p_ready: ready });
export const startRoom = (code: string) => call<Room>("start_room", { p_code: code });
export const setRoomOption = (code: string, option: string) => call<Room>("set_room_option", { p_code: code, p_option: option });
export const setRoomLevel = (code: string, level: number) => call<Room>("set_room_level", { p_code: code, p_level: level });
export const setRoomRace = (code: string, seconds: number) => call<Room>("set_room_race", { p_code: code, p_seconds: seconds });
export const createPackRoom = (pack: string) => call<Room>("create_pack_room", { p_pack: pack });
/** Starts a game alone, checked by the server so it can count on leaderboards. */
export const startSolo = (game: string, option: string | null, level: number, race = 0) => call<Room>("start_solo", { p_game: game, p_option: option, p_level: level, p_race: race });
export const playMove = (code: string, match: string, move: Record<string, unknown>) => call<Room>("play_move", { p_code: code, p_match: match, p_move: move });
export const leaveRoom = (code: string) => call<null>("leave_room", { p_code: code });

export async function joinRoom(code: string): Promise<Room> {
  const result = await call<Room | { error: string }>("join_room", { p_code: code });
  if ("error" in result) throw new RoomError("We can't find that room. Check the code and try again.");
  return result;
}

export const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

// Remembers the room or tournament a player was invited to while they log in or sign up.
const PENDING_KEY = "ajuju-pending-room";
const PENDING_FOR_MS = 60 * 60 * 1000;

export function rememberRoom(code: string, tournament = false) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ code, tournament, at: Date.now() })); } catch { /* optional */ }
}

export function forgetRoom() {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* optional */ }
}

/** Where to go after logging in: the invited room if there is one, otherwise home. */
export function pathAfterLogin() {
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null") as { code?: string; tournament?: boolean; at?: number } | null;
    if (saved?.code && cleanCode(saved.code) === saved.code && Date.now() - (saved.at ?? 0) < PENDING_FOR_MS) {
      return `/${saved.tournament ? "t" : "room"}/${saved.code}`;
    }
  } catch { /* fall through */ }
  return "/";
}
