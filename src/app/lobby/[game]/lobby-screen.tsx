"use client";
import { useParams } from "next/navigation";
import GameLobby from "@/components/game-lobby";
const gameNames: Record<string, string> = { football_trivia:"Football Trivia", memory:"Memory Match", tic:"Tic-Tac-Toe", rps:"Rock Paper Scissors", flags:"Flag Rush", capital:"Capital Clash", trivia:"Topic Trivia", word_guess:"Word Guess" };
export default function LobbyScreen() {
  const params = useParams<{ game: string }>();
  const gameName = gameNames[params.game];
  if (!gameName) return <main className="lobby-page"><h1>Game not found</h1></main>;
  return <GameLobby gameId={params.game} gameName={gameName} />;
}
