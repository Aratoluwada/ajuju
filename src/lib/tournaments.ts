import { call } from "@/lib/rooms";

export type Format = "live" | "anytime" | "knockout";
export type TournamentStatus = "lobby" | "active" | "finished" | "cancelled";

/** What an invitation shows, before anyone has logged in. */
export type TournamentCard = {
  code: string;
  title: string;
  game: string;
  format: Format;
  /** True when the host wrote the questions. */
  custom: boolean;
  status: TournamentStatus;
  endsAt: string;
  host: string | null;
  players: number;
};

export type TournamentPlayer = {
  id: string;
  name: string;
  avatar: number;
  state: "joined" | "playing" | "done" | "out" | "missed";
  ready: boolean;
  /** Has the page open. */
  here: boolean;
  score: number | null;
  place: number | null;
};

export type TournamentMatch = {
  round: number;
  slot: number;
  a: string | null;
  b: string | null;
  status: "pending" | "playing" | "done";
  winner: string | null;
  decided: "played" | "coin" | "walkover" | "bye" | null;
  draws: number;
};

export type Tournament = Omit<TournamentCard, "players"> & {
  id: string;
  option: string | null;
  level: number | null;
  race: number;
  hours: number;
  round: number;
  rounds: number;
  roundEndsAt: string | null;
  version: number;
  serverNow: string;
  me: string;
  isHost: boolean;
  joined: boolean;
  /** Where I am in it. */
  state: TournamentPlayer["state"] | null;
  /** The code of the room my game is in, while it's on. */
  room: string | null;
  maxPlayers: number;
  players: TournamentPlayer[];
  /** Only for knockouts. */
  matches: TournamentMatch[] | null;
};

export type NewTournament = { title: string; game: string; format: Format; hours: number; option: string | null; level: number | null; race: number; quiz: string | null };

export const createTournament = ({ title, game, format, hours, option, level, race, quiz }: NewTournament) =>
  call<Tournament>("create_tournament", { p_title: title, p_game: game, p_format: format, p_hours: hours, p_option: option, p_level: level, p_race: race, p_pack: quiz });
export const getCard = (code: string) => call<TournamentCard | null>("tournament_card", { p_code: code });
export const getTournament = (code: string) => call<Tournament | null>("get_tournament", { p_code: code });
export const joinTournament = (code: string) => call<Tournament>("join_tournament", { p_code: code });
export const leaveTournament = (code: string) => call<Tournament>("leave_tournament", { p_code: code });
export const startTournament = (code: string) => call<Tournament>("start_tournament", { p_code: code });
export const playTournament = (code: string) => call<Tournament>("play_tournament", { p_code: code });
export const readyForMatch = (code: string, ready: boolean) => call<Tournament>("ready_tournament", { p_code: code, p_ready: ready });
export const endTournament = (code: string) => call<Tournament>("end_tournament", { p_code: code });
export const myTournaments = () => call<TournamentCard[]>("my_tournaments", {});

/** In the order they're offered. Which games suit which format must match private.has_format. */
export const FORMATS: { format: Format; name: string; note: string; card: string; sticker: string }[] = [
  { format: "live", name: "Live together", note: "Everyone plays at once when you press start.", card: "Everyone plays live", sticker: "drum" },
  { format: "anytime", name: "Play anytime", note: "Same questions for all, one try each, until time runs out.", card: "Play anytime, one try each", sticker: "sun" },
  { format: "knockout", name: "Knockout", note: "Two by two. Lose and you're out, until the final.", card: "Knockout, two by two", sticker: "crown" },
];
export const formatOf = (format: Format) => FORMATS.find((item) => item.format === format)!;

export const suitsFormat = (game: string, format: Format) =>
  format === "knockout" || (format === "live" ? game !== "tic_tac_toe" : game !== "tic_tac_toe" && game !== "rock_paper_scissors");

export const DURATIONS = [{ value: 1, label: "1 hour" }, { value: 24, label: "24 hours" }, { value: 72, label: "3 days" }, { value: 168, label: "1 week" }];

/** Time until something, such as "2 days" or "40 minutes". Both times come from the server. */
export function timeUntil(end: string, now: string) {
  const minutes = Math.max(0, Math.ceil((new Date(end).getTime() - new Date(now).getTime()) / 60_000));
  const [count, unit] = minutes < 90 ? [minutes, "minute"] : minutes < 48 * 60 ? [Math.round(minutes / 60), "hour"] : [Math.round(minutes / 1440), "day"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** "Final", "Semi-finals" and so on. */
export function roundName(round: number, rounds: number) {
  const left = rounds - round;
  return left === 0 ? "Final" : left === 1 ? "Semi-finals" : left === 2 ? "Quarter-finals" : `Round ${round}`;
}

/** Same as "1st place". */
export function ordinal(n: number) {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${suffix}`;
}
