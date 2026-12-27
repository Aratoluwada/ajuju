import type { Metadata } from "next";
import LeaderboardScreen from "@/components/leaderboard-screen";
import { getGame } from "@/lib/content/games";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Leaderboard" };

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ game?: string }> }) {
  await requirePlayerOrGuest();
  const { game } = await searchParams;
  return <LeaderboardScreen startGame={(game && getGame(game)?.id) || null} />;
}
