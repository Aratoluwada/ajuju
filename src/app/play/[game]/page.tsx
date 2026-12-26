import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGame } from "@/lib/content/games";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";
import GameScreen from "./game-screen";

type Props = { params: Promise<{ game: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = getGame((await params).game);
  return game ? { title: game.name, description: game.how } : {};
}

export default async function PlayPage({ params }: Props) {
  const game = getGame((await params).game);
  if (!game) notFound();
  await requirePlayerOrGuest();
  return <GameScreen id={game.id} />;
}
