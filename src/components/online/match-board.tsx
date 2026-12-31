"use client";

import { useEffect, useState } from "react";
import NewStickers from "@/components/ui/new-stickers";
import MatchPoints from "@/components/ui/match-points";
import { getGameByRoomKey } from "@/lib/content/games";
import { recordGame } from "@/lib/player";
import { useSoundWhen } from "@/lib/sound";
import type { AnyMatch, Match, QuizState, RaceState, RoomMember } from "@/lib/rooms";
import OnlineMemoryMatch from "./memory-match";
import OnlineQuiz from "./quiz";
import OnlineRace from "./race";
import OnlineRockPaperScissors from "./rock-paper-scissors";
import OnlineTicTacToe from "./tic-tac-toe";
import OnlineWordGuess from "./word-guess";

type Props = {
  match: AnyMatch;
  me: string;
  members: RoomMember[];
  clockOffset: number;
  onMove: (move: Record<string, unknown>) => Promise<boolean>;
  onLeave: () => void;
};

function didWin(match: AnyMatch, me: string) {
  if (match.game === "tic_tac_toe") return match.state.winner === me;
  return !match.state.tied && match.state.standings?.find((row) => row.userId === me)?.place === 1;
}

export default function MatchBoard(props: Props) {
  const { match, me } = props;
  const [earned, setEarned] = useState<string[]>([]);
  const finished = match.status === "finished";
  const won = finished && didWin(match, me);
  const { id, game } = match;
  const alone = "solo" in match.state && match.state.solo === true;

  // A race has a countdown of its own.
  useSoundWhen(!finished && !("race" in match.state) && "go", id);

  useEffect(() => {
    // Tournament games played alone have their own ending.
    if (!finished || alone) return;
    const gameId = getGameByRoomKey(game)?.id;
    if (!gameId) return;
    // Each match is counted once, even if this page is opened again.
    const timer = window.setTimeout(() => {
      const stickers = recordGame({ game: gameId, won, online: true }, id);
      if (stickers.length) setEarned(stickers);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [finished, won, id, game, alone]);

  return <>
    <Board {...props} />
    {finished && !alone && <MatchPoints points={match.state.points?.[me]} custom={game === "custom_quiz"} />}
    <NewStickers ids={earned} />
  </>;
}

function Board({ match, members, ...rest }: Props) {
  switch (match.game) {
    case "tic_tac_toe": return <OnlineTicTacToe match={match} members={members} {...rest} />;
    case "rock_paper_scissors": return <OnlineRockPaperScissors match={match} {...rest} />;
    case "memory_match": return <OnlineMemoryMatch match={match} {...rest} />;
    case "word_guess": return <OnlineWordGuess match={match} {...rest} />;
    default: return "race" in match.state
      ? <OnlineRace match={match as Match<RaceState>} {...rest} />
      : <OnlineQuiz match={match as Match<QuizState>} {...rest} />;
  }
}
