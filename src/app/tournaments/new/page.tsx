import type { Metadata } from "next";
import NewTournamentScreen from "@/components/tournament/new-tournament";
import { getGame } from "@/lib/content/games";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Make a tournament" };

export default async function Page({ searchParams }: { searchParams: Promise<{ game?: string; quiz?: string }> }) {
  await requirePlayerOrGuest();
  const { game, quiz } = await searchParams;
  return <NewTournamentScreen game={getGame(game ?? "")?.roomKey ?? "flag_rush"} quiz={typeof quiz === "string" ? quiz : null} />;
}
