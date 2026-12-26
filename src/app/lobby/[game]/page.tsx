import { notFound, redirect } from "next/navigation";
import { getGame } from "@/lib/content/games";

/** Old links. Rooms now start from the game's own page. */
export default async function LobbyPage({ params }: { params: Promise<{ game: string }> }) {
  const game = getGame((await params).game);
  if (!game) notFound();
  redirect(`/play/${game.id}`);
}
