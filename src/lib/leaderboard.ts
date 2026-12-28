import { createClient } from "@/lib/supabase/client";

export type Period = "week" | "all";
export type Leaderboard = {
  rows: { /** Null for guests. */ id: string | null; place: number; name: string; avatar: number; points: number; isMe: boolean }[];
  /** Null until this player has points, or if they've chosen not to be shown. */
  me: { place: number; points: number } | null;
  players: number;
};

/** The top 50. A null game means all of them together. */
export async function getLeaderboard(game: string | null, period: Period): Promise<Leaderboard> {
  const { data, error } = await createClient().rpc("get_leaderboard", { p_game: game, p_period: period });
  if (error) throw new Error("We couldn't load the leaderboard. Check your connection and try again.");
  return data as Leaderboard;
}
