"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sheet } from "@/components/ui/account-sheet";
import { Avatar, Sticker } from "@/components/ui/art";
import ReportSheet, { type Reportable } from "@/components/ui/report-sheet";
import TabScreen from "@/components/ui/tab-screen";
import { GAMES, getGame } from "@/lib/content/games";
import { getLeaderboard, type Leaderboard, type Period } from "@/lib/leaderboard";
import { usePlayer } from "@/lib/player";

const PERIODS: { period: Period; label: string }[] = [{ period: "week", label: "This week" }, { period: "all", label: "All time" }];

export default function LeaderboardScreen({ startGame }: { startGame: string | null }) {
  const { status } = usePlayer();
  const [gameId, setGameId] = useState(startGame);
  const [period, setPeriod] = useState<Period>("week");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; board: Leaderboard | null } | null>(null);
  const [help, setHelp] = useState(false);
  const [reporting, setReporting] = useState<Reportable | null>(null);

  const game = gameId ? getGame(gameId) : undefined;
  const roomKey = game?.roomKey ?? null;
  const key = `${roomKey}:${period}:${attempt}`;

  useEffect(() => {
    let active = true;
    getLeaderboard(roomKey, period).then(
      (board) => { if (active) setLoaded({ key, board }); },
      () => { if (active) setLoaded({ key, board: null }); },
    );
    return () => { active = false; };
  }, [roomKey, period, key]);

  const loading = loaded?.key !== key;
  const board = loading ? null : loaded.board;
  const top = board?.rows.slice(0, 3) ?? [];

  return (
    <TabScreen className="leaderboard">
      <div className="title-row">
        <h1 className="page-title">Leaderboard</h1>
        <button type="button" className="pill-button" onClick={() => setHelp(true)}>How it works</button>
      </div>
      <div className="segmented" role="group" aria-label="Time">
        {PERIODS.map((item) => <button key={item.period} type="button" aria-pressed={item.period === period} onClick={() => setPeriod(item.period)}>{item.label}</button>)}
      </div>
      <div className="game-chips" role="group" aria-label="Game">
        <button type="button" aria-pressed={!game} onClick={() => setGameId(null)}><Sticker art="trophy" size={34} />All games</button>
        {GAMES.map((item) => <button key={item.id} type="button" aria-pressed={item.id === gameId} onClick={() => setGameId(item.id)}><Sticker art={item.sticker} size={34} />{item.name}</button>)}
      </div>

      {loading && (
        <div className="stack" role="status" aria-label="Loading the leaderboard">
          <div className="skeleton" style={{ height: 230 }} />
          {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}
        </div>
      )}

      {!loading && !board && (
        <div className="empty">
          <Sticker art="tic" size={110} tilt={-6} />
          <h2>The leaderboard didn&apos;t load</h2>
          <p>Check your connection, then try again.</p>
          <button type="button" className="btn" onClick={() => setAttempt((value) => value + 1)}>Try again</button>
        </div>
      )}

      {board && board.rows.length === 0 && (
        <div className="empty">
          <Sticker art="trophy" size={130} tilt={-6} />
          <h2>First place is free</h2>
          <p>Nobody has points {game ? `in ${game.name} ` : ""}{period === "week" ? "this week" : "yet"}. Play a game and take the top spot.</p>
          <Link href={game ? `/play/${game.id}` : "/"} className="btn">{game ? `Play ${game.name}` : "Pick a game"}</Link>
        </div>
      )}

      {board && board.rows.length > 0 && <>
        <ol className="top-three">
          {top.map((row, i) => (
            <li key={i} className={`spot-${i + 1}`}>
              <div>{i === 0 && <Sticker art="crown" size={64} tilt={-4} />}<Avatar id={row.avatar} size={i === 0 ? 92 : 72} className="ring" /></div>
              <Name row={row} onTap={setReporting} />
              <span>{row.points.toLocaleString("en")}</span>
              <b>{row.place}</b>
            </li>
          ))}
        </ol>
        {board.rows.length > 3 && (
          <ol className="standings">
            {board.rows.slice(3).map((row, i) => (
              <li key={i} className={row.isMe ? "is-me" : ""}>
                <b>{row.place}</b>
                <Avatar id={row.avatar} size={44} />
                <Name row={row} onTap={setReporting} />
                <span>{row.points.toLocaleString("en")}</span>
              </li>
            ))}
          </ol>
        )}
        {status === "member" && (
          <p className="my-place">{board.me
            ? <>You&apos;re <strong>number {board.me.place.toLocaleString("en")}</strong> of {board.players.toLocaleString("en")} with <strong>{board.me.points.toLocaleString("en")} points</strong></>
            : "You're not on this board yet. Play a game to join in."}</p>
        )}
      </>}

      {status === "guest" && !loading && (
        <div className="stack">
          <p className="board-note">Guests can look, but you need an account to earn points.</p>
          <Link href="/signup" className="btn">Make an account</Link>
        </div>
      )}

      {reporting && <ReportSheet key={reporting.id} player={reporting} onClose={() => setReporting(null)} />}
      {help && (
        <Sheet label="How points work" onClose={() => setHelp(false)}>
          <Sticker art="trophy" size={96} tilt={-6} />
          <h2>How points work</h2>
          <dl className="points-help">
            <div><dt>Quizzes on your own</dt><dd>1 point for each right answer on very easy, up to 5 on very hard. Races count the same.</dd></div>
            <div><dt>Memory Match and Word Guess</dt><dd>Up to 10 points on very easy, and up to 50 on very hard.</dd></div>
            <div><dt>With friends</dt><dd>50 for winning, 30 for second and 20 for third. Harder levels give more.</dd></div>
            <div><dt>Daily limits</dt><dd>Up to 200 points a day alone in each game. Playing the same person counts 10 times a day.</dd></div>
            <div><dt>Every Monday</dt><dd>The weekly board starts again. The all-time board never does.</dd></div>
          </dl>
          <div className="stack"><button type="button" className="btn" onClick={() => setHelp(false)}>Got it</button></div>
        </Sheet>
      )}
    </TabScreen>
  );
}

/** Members can tap another player to report them. */
function Name({ row, onTap }: { row: Leaderboard["rows"][number]; onTap: (player: Reportable) => void }) {
  const { id, name, avatar } = row;
  if (row.isMe || !id) return <strong>{row.isMe ? "You" : name}</strong>;
  return <button type="button" className="player-name" aria-label={`${name}, more options`} onClick={() => onTap({ id, name, avatar })}><strong>{name}</strong></button>;
}
