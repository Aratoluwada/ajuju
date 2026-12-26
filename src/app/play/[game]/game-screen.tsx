"use client";

import { useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import GameCover from "@/components/game-cover";
import SoloMemoryMatch from "@/components/solo/memory-match";
import SoloQuiz from "@/components/solo/quiz";
import SoloRockPaperScissors from "@/components/solo/rock-paper-scissors";
import SoloTicTacToe from "@/components/solo/tic-tac-toe";
import SoloWordGuess from "@/components/solo/word-guess";
import { getGame } from "@/lib/content/games";

const never = () => () => undefined;

/** False on the server and for the first moment in the browser. */
const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);

export default function GameScreen({ id }: { id: string }) {
  const search = useSearchParams();
  const inBrowser = useInBrowser();
  const game = getGame(id)!;
  const mode = game.modes.find((option) => option.mode === search.get("mode"))?.mode;

  if (!mode) return <GameCover game={game} />;
  // Games deal random questions and cards, so they can't be drawn on the server.
  if (!inBrowser) {
    return (
      <main className={`screen pale ${game.tone}`} role="status" aria-label="Loading the game">
        <div className="skeleton" style={{ width: 48, height: 48 }} />
        <div className="skeleton" style={{ flex: 1 }} />
        <div className="skeleton" style={{ height: 60 }} />
      </main>
    );
  }
  switch (game.id) {
    case "memory": return <SoloMemoryMatch />;
    case "tic": return <SoloTicTacToe mode={mode === "two" ? "two" : "computer"} />;
    case "rps": return <SoloRockPaperScissors />;
    case "word_guess": return <SoloWordGuess />;
    default: return <SoloQuiz game={game} />;
  }
}
