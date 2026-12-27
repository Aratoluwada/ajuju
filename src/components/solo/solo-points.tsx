"use client";

import Link from "next/link";
import MatchPoints from "@/components/ui/match-points";
import { usePlayer } from "@/lib/player";

/** Points for a game played alone. Guests are told how to start earning them. */
export default function SoloPoints({ points, deserved }: { points: number | undefined; deserved: boolean }) {
  const { status } = usePlayer();
  if (status === "guest") return <p className="board-note"><Link href="/signup" className="text-link">Make an account</Link> to earn points for the leaderboard.</p>;
  if (points === undefined) return null;
  if (points === 0 && deserved) return <p className="board-note">You&apos;ve earned all 200 points you can get alone in this game today. Come back tomorrow, or play with friends.</p>;
  return <MatchPoints points={points} />;
}
