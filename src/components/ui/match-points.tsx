import Link from "next/link";
import { Sticker } from "./art";

type Props = {
  /** Undefined for matches from before points were shown. */
  points: number | undefined;
  /** Players' own questions never count, because someone knows the answers. */
  custom?: boolean;
};

/** The leaderboard points a game has just earned. */
export default function MatchPoints({ points, custom }: Props) {
  if (custom) return <p className="board-note">Your own questions are just for fun, so they don&apos;t count on the leaderboards.</p>;
  if (points === undefined) return null;
  return (
    <Link href="/leaderboard" className="points-won">
      <Sticker art="trophy" size={44} tilt={-6} />
      <strong>{points > 0 ? `+${points} points` : "No points this time"}</strong>
      <span>Leaderboard</span>
    </Link>
  );
}
