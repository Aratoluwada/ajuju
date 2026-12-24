import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GameLobby from "@/components/game-lobby";
import LobbyShell from "@/components/lobby-shell";
import RoomGate from "@/components/room-gate";
import { getGame } from "@/lib/content/games";
import { getPlayerState } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Play with friends" };

// Not linked from the menu until Stage 4 makes the matches playable.
export default async function LobbyPage({ params }: { params: Promise<{ game: string }> }) {
  const game = getGame((await params).game);
  if (!game?.roomKey) notFound();

  const player = await getPlayerState();
  return (
    <LobbyShell>
      {player === "ready"
        ? <GameLobby gameName={game.name} roomKey={game.roomKey} />
        : <RoomGate needsProfile={player === "needs-profile"} />}
    </LobbyShell>
  );
}
