"use client";

import { useEffect, useState } from "react";
import MatchBoard from "@/components/online/match-board";
import WhenFinished from "@/components/solo/when-finished";
import { Sheet } from "@/components/ui/account-sheet";
import { Avatar, Sticker } from "@/components/ui/art";
import MatchPoints from "@/components/ui/match-points";
import NewStickers from "@/components/ui/new-stickers";
import { getGameByRoomKey } from "@/lib/content/games";
import { recordGame, usePlayer } from "@/lib/player";
import { playMove, type AnyMatch, type GroupState } from "@/lib/rooms";
import { useSoundWhen } from "@/lib/sound";
import type { Format } from "@/lib/tournaments";
import { useRoom } from "@/lib/use-room";

type Props = { code: string; format: Format; onClose: () => void };

/** One tournament game, from the first question to the final score. */
export default function TournamentGame({ code, format, onClose }: Props) {
  const { room, loaded, offline, busy, error, clockOffset, refresh, act, leave } = useRoom(code);
  const [leaving, setLeaving] = useState(false);
  const [scoreFor, setScoreFor] = useState("");
  const match = room?.match;
  const game = room ? getGameByRoomKey(room.game) : undefined;
  const alone = format === "anytime";

  if (!match) {
    if (loaded) {
      return (
        <main className="screen lime message-screen">
          <Sticker art="drum" size={160} tilt={-6} />
          <h1>{offline ? "We can't reach the game" : "This game has ended"}</h1>
          <div className="stack">
            {offline && <button type="button" className="btn" onClick={() => void refresh()}>Try again</button>}
            <button type="button" className={`btn ${offline ? "soft" : ""}`} onClick={onClose}>Back to the tournament</button>
          </div>
        </main>
      );
    }
    return <main className="screen" role="status" aria-label="Loading the game"><div className="skeleton" style={{ height: 48 }} /><div className="skeleton" style={{ height: 220 }} /><div className="skeleton" style={{ height: 260 }} /></main>;
  }

  const finished = match.status === "finished";
  if (finished && alone && scoreFor === match.id) return <MyScore match={match} me={room.me} onClose={onClose} />;

  async function giveUp() {
    if (await leave()) onClose();
  }

  const shell = finished && !alone ? "lime" : `board ${match.game === "tic_tac_toe" ? "pink" : `pale ${game?.tone ?? "blue"}`}`;
  return (
    <main className={`screen ${shell}`}>
      <MatchBoard
        key={match.id} match={match} me={room.me} members={room.members} clockOffset={clockOffset}
        onMove={(move) => act(() => playMove(code, match.id, move))} onLeave={() => setLeaving(true)}
      />
      {offline && <p className="notice" role="status">You&apos;re offline. We&apos;ll catch up when you&apos;re back.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {finished && alone && <WhenFinished id={match.id} delay={1200} onDone={() => setScoreFor(match.id)} />}
      {finished && !alone && <button type="button" className="btn push-down" onClick={onClose}>Back to the tournament</button>}
      {leaving && !finished && (
        <Sheet label="Leave the game?" onClose={() => setLeaving(false)}>
          <h2>Leave the game?</h2>
          <p>{alone ? "The clock keeps running while you're away. You can come back, but you only get this one try."
            : format === "knockout" ? "If you leave now, you're out of the tournament."
            : "You can't come back in, and you'll finish last."}</p>
          <div className="stack">
            <button type="button" className="btn" onClick={() => setLeaving(false)}>Keep playing</button>
            <button type="button" className="btn soft" disabled={busy} onClick={alone ? onClose : giveUp}>Leave anyway</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function scoreText(match: AnyMatch, score: number) {
  const state = match.state;
  if (match.game === "memory_match") return `${score} of ${match.state.cards / 2} pairs`;
  if (match.game === "word_guess") return score > 0 ? `Got it in ${7 - score}` : "Out of tries";
  return `${score} out of ${"rounds" in state ? state.rounds : 10}`;
}

/** The end of a game played alone. How it compares is on the tournament's page. */
function MyScore({ match, me, onClose }: { match: AnyMatch; me: string; onClose: () => void }) {
  const { avatar } = usePlayer();
  const [earned, setEarned] = useState<string[]>([]);
  const state = match.state as GroupState;
  const score = state.scores[me] ?? 0;
  const { id, game } = match;
  useSoundWhen(score >= 8 ? "win" : "done");

  useEffect(() => {
    const gameId = getGameByRoomKey(game)?.id;
    if (!gameId) return;
    // Counted once for each match, even if this page is opened again.
    const timer = window.setTimeout(() => {
      const stickers = recordGame({ game: gameId, won: score >= 5, online: true }, id);
      if (stickers.length) setEarned(stickers);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id, game, score]);

  return (
    <main className="screen lime message-screen">
      <div className="push-down"><Avatar id={avatar} size={168} className="ring" /></div>
      <h1>{scoreText(match, score)}</h1>
      <p>That was your one try. Now see how the others do.</p>
      <div className="stack">
        <MatchPoints points={state.points?.[me]} custom={game === "custom_quiz"} />
        <NewStickers ids={earned} />
        <button type="button" className="btn" onClick={onClose}>See the table</button>
      </div>
    </main>
  );
}
