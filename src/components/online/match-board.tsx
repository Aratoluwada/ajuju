"use client";

import type { AnyMatch, RoomMember } from "@/lib/rooms";
import OnlineMemoryMatch from "./memory-match";
import OnlineQuiz from "./quiz";
import OnlineRockPaperScissors from "./rock-paper-scissors";
import OnlineTicTacToe from "./tic-tac-toe";
import OnlineWordGuess from "./word-guess";

type Props = {
  match: AnyMatch;
  me: string;
  members: RoomMember[];
  clockOffset: number;
  onMove: (move: Record<string, unknown>) => Promise<boolean>;
};

export default function MatchBoard({ match, members, ...rest }: Props) {
  switch (match.game) {
    case "tic_tac_toe": return <OnlineTicTacToe match={match} members={members} {...rest} />;
    case "rock_paper_scissors": return <OnlineRockPaperScissors match={match} {...rest} />;
    case "memory_match": return <OnlineMemoryMatch match={match} {...rest} />;
    case "word_guess": return <OnlineWordGuess match={match} {...rest} />;
    default: return <OnlineQuiz match={match} {...rest} />;
  }
}
