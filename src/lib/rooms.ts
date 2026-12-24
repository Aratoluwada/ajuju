import { createClient } from "@/lib/supabase/client";

export type RoomMember = {
  userId: string;
  username: string;
  displayName: string;
  countryCode: string | null;
  isHost: boolean;
  isReady: boolean;
  isAway: boolean;
};

export type Room = {
  id: string;
  code: string;
  status: "lobby" | "active" | "finished" | "expired";
  game: string;
  maxPlayers: number;
  /** Goes up on every change, so an older reply can be ignored. */
  version: number;
  me: string;
  members: RoomMember[];
};

/** An error whose message is written for players. */
export class RoomError extends Error {}

const GENERIC_ERROR = "Something went wrong. Check your connection and try again.";

async function call<T>(name: string, args: Record<string, unknown>, retry = true): Promise<T> {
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
export const leaveRoom = (code: string) => call<null>("leave_room", { p_code: code });

export async function joinRoom(code: string): Promise<Room> {
  const result = await call<Room | { error: string }>("join_room", { p_code: code });
  if ("error" in result) throw new RoomError("We can't find that room. Check the code and try again.");
  return result;
}

export const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

// Remembers the room a player was invited to while they log in or sign up.
const PENDING_KEY = "ajuju-pending-room";
const PENDING_FOR_MS = 60 * 60 * 1000;

export function rememberRoom(code: string) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* optional */ }
}

export function forgetRoom() {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* optional */ }
}

/** Where to go after logging in: the invited room if there is one, otherwise home. */
export function pathAfterLogin() {
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY) ?? "null") as { code?: string; at?: number } | null;
    if (saved?.code && cleanCode(saved.code) === saved.code && Date.now() - (saved.at ?? 0) < PENDING_FOR_MS) {
      return `/room/${saved.code}`;
    }
  } catch { /* fall through */ }
  return "/";
}
