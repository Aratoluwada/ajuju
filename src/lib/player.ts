"use client";

import { useSyncExternalStore } from "react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { STICKERS } from "@/lib/content/stickers";
import { createClient } from "@/lib/supabase/client";

/**
 * The player on this device: who they are, their avatar, stickers and totals.
 *
 * Guests are kept in this browser only. Signed-in players are also saved to
 * their profile, so everything follows them to another phone.
 */
export type Progress = {
  stickers: string[];
  games: number;
  wins: number;
  /** Ids of the different games tried. */
  played: string[];
  /** Best score by game, and by game and level, such as "flags-3". */
  best: Record<string, number>;
  daily: { day: string; pick: string; right: boolean } | null;
  /** Online matches already counted, newest last. */
  matches: string[];
};

export type GameEvent = { game: string; won: boolean; score?: number; level?: number; race?: number; online?: boolean };

export type Player = {
  /** "loading" until we know whether someone is logged in. */
  status: "loading" | "guest" | "member";
  id: string | null;
  name: string;
  username: string;
  country: string | null;
  avatar: number;
  progress: Progress;
};

const KEY = "ajuju-player-v1";
const EMPTY: Progress = { stickers: [], games: 0, wins: 0, played: [], best: {}, daily: null, matches: [] };
const NOBODY: Player = { status: "loading", id: null, name: "", username: "", country: null, avatar: 0, progress: EMPTY };

let player = NOBODY;
/** The account this browser's progress belongs to. Null means a guest's. */
let owner: string | null = null;
let restored = false;
let saveTimer: number | undefined;
/** True from choosing an avatar until the account has it. */
let avatarUnsaved = false;
const listeners = new Set<() => void>();

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const count = (value: unknown) => (typeof value === "number" && value >= 0 && Number.isFinite(value) ? Math.floor(value) : 0);

/** Saved data can be old, edited or damaged, so keep only what makes sense. */
function clean(value: unknown): Progress {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<Record<keyof Progress, unknown>>;
  const best = raw.best && typeof raw.best === "object" ? Object.entries(raw.best).filter(([, score]) => typeof score === "number") : [];
  const daily = raw.daily as Progress["daily"];
  return {
    stickers: strings(raw.stickers).filter((id) => STICKERS.some((sticker) => sticker.id === id)),
    games: count(raw.games),
    wins: count(raw.wins),
    played: strings(raw.played).slice(0, 20),
    best: Object.fromEntries(best) as Record<string, number>,
    daily: daily && typeof daily.day === "string" && typeof daily.pick === "string" ? { day: daily.day, pick: daily.pick, right: Boolean(daily.right) } : null,
    matches: strings(raw.matches).slice(-20),
  };
}

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** Joins two sets of progress. Totals are added only when a guest makes an account. */
function join(a: Progress, b: Progress, add: boolean): Progress {
  const best = { ...a.best };
  for (const [game, score] of Object.entries(b.best)) best[game] = Math.max(best[game] ?? 0, score);
  return {
    stickers: union(a.stickers, b.stickers),
    games: add ? a.games + b.games : Math.max(a.games, b.games),
    wins: add ? a.wins + b.wins : Math.max(a.wins, b.wins),
    played: union(a.played, b.played),
    best,
    daily: (a.daily?.day ?? "") >= (b.daily?.day ?? "") ? a.daily : b.daily,
    matches: union(a.matches, b.matches).slice(-20),
  };
}

function set(next: Partial<Player>) {
  player = { ...player, ...next };
  try { localStorage.setItem(KEY, JSON.stringify({ owner, avatar: player.avatar, progress: player.progress })); } catch { /* private browsing */ }
  listeners.forEach((listener) => listener());
}

function restore() {
  if (restored) return;
  restored = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { owner?: unknown; avatar?: unknown; progress?: unknown };
    owner = typeof saved.owner === "string" ? saved.owner : null;
    player = { ...player, avatar: Math.min(8, count(saved.avatar)), progress: clean(saved.progress) };
  } catch { /* start fresh */ }
}

function saveToAccount() {
  if (player.status !== "member" || !player.id) return;
  window.clearTimeout(saveTimer);
  const { id, avatar, progress } = player;
  saveTimer = window.setTimeout(() => {
    // If this fails, the browser copy is joined with the account on the next visit.
    void createClient().from("profiles").update({ avatar, progress }).eq("id", id)
      .then(({ error }) => { if (!error && player.avatar === avatar) avatarUnsaved = false; }, () => undefined);
  }, 600);
}

/** Works out who is logged in and joins their saved progress with this browser's. */
export async function loadPlayer(attempt = 0) {
  restore();
  try {
    const supabase = createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    // A dropped connection doesn't mean they've logged out.
    if (error && isAuthRetryableFetchError(error)) { tryAgain(attempt); return; }
    if (!user) { set({ status: "guest", id: null, name: "", username: "", country: null }); return; }

    const { data, error: profileError } = await supabase.from("profiles").select("display_name, username, country_code, avatar, progress").eq("id", user.id).maybeSingle();
    if (profileError) { tryAgain(attempt); return; }
    if (!data) { set({ status: "guest", id: null }); return; }

    const saved = clean(data.progress);
    const wasGuest = owner === null;
    // Someone else's progress on a shared phone must not end up in this account.
    const mine = wasGuest || owner === user.id;
    const progress = mine ? join(saved, player.progress, wasGuest) : saved;
    const keepMine = mine && (avatarUnsaved || (wasGuest && data.avatar === 0));
    const avatar = keepMine ? player.avatar : data.avatar;
    owner = user.id;
    set({
      status: "member", id: user.id, avatar, progress,
      name: data.display_name ?? "", username: data.username ?? "", country: data.country_code?.trim() ?? null,
    });
    if (avatar !== data.avatar || JSON.stringify(progress) !== JSON.stringify(saved)) saveToAccount();
  } catch {
    // Supabase isn't set up in this preview.
    set({ status: "guest", id: null });
  }
}

function tryAgain(attempt: number) {
  if (attempt < 5) window.setTimeout(() => void loadPlayer(attempt + 1), 1000 * (attempt + 1));
  else if (player.status === "loading") set({ status: "guest", id: null });
}

/** Clears this browser after logging out, so the next person starts fresh. */
export function forgetPlayer() {
  window.clearTimeout(saveTimer);
  avatarUnsaved = false;
  owner = null;
  player = NOBODY;
  set({ status: "guest" });
}

export function setAvatar(avatar: number) {
  avatarUnsaved = true;
  set({ avatar });
  saveToAccount();
}

export const bestKey = (game: string, level: number, race = 0) => `${game}-${level}${race ? `-race${race}` : ""}`;

function withBest(best: Record<string, number>, { game, level, race, score }: GameEvent) {
  if (score === undefined) return best;
  const next = { ...best };
  for (const key of level ? [game, bestKey(game, level, race)] : [game]) next[key] = Math.max(next[key] ?? 0, score);
  return next;
}

/** Counts a finished game and returns the ids of any stickers it won. */
export function recordGame(event: GameEvent, matchId?: string): string[] {
  restore();
  const old = player.progress;
  if (matchId && old.matches.includes(matchId)) return [];
  const isGame = event.game !== "daily";
  const progress: Progress = {
    ...old,
    games: old.games + (isGame ? 1 : 0),
    wins: old.wins + (isGame && event.won ? 1 : 0),
    played: isGame ? union(old.played, [event.game]) : old.played,
    best: event.online ? old.best : withBest(old.best, event),
    matches: matchId ? [...old.matches, matchId].slice(-20) : old.matches,
  };
  const won = STICKERS.filter((sticker) => !old.stickers.includes(sticker.id) && sticker.earned(event, progress)).map((sticker) => sticker.id);
  set({ progress: { ...progress, stickers: [...old.stickers, ...won] } });
  saveToAccount();
  return won;
}

export function answerDaily(day: string, pick: string, right: boolean): string[] {
  restore();
  if (player.progress.daily?.day === day) return [];
  set({ progress: { ...player.progress, daily: { day, pick, right } } });
  return recordGame({ game: "daily", won: right });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const read = () => { restore(); return player; };
const readOnServer = () => NOBODY;

export const usePlayer = () => useSyncExternalStore(subscribe, read, readOnServer);
