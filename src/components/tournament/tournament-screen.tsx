"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Winner } from "@/components/online/shared";
import { Sheet } from "@/components/ui/account-sheet";
import { Avatar, Sticker } from "@/components/ui/art";
import GameTop from "@/components/ui/game-top";
import ReportSheet, { type Reportable } from "@/components/ui/report-sheet";
import { getGameByRoomKey } from "@/lib/content/games";
import { ROOM_OPTIONS } from "@/lib/content/room-options";
import { levelName } from "@/lib/games/levels";
import { forgetRoom } from "@/lib/rooms";
import {
  endTournament, formatOf, joinTournament, leaveTournament, ordinal, playTournament, readyForMatch, startTournament, timeUntil,
  type Tournament, type TournamentPlayer,
} from "@/lib/tournaments";
import { useSoundOnMore } from "@/lib/sound";
import { useTournament } from "@/lib/use-tournament";
import Invite from "./invite";
import { Bracket, NextMatch } from "./knockout";
import TournamentGame from "./tournament-game";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What's being played, in one line. */
function facts({ game, custom, format, option, level, race }: Tournament) {
  const choice = ROOM_OPTIONS[game]?.choices.find((item) => item.value === option)?.label;
  return [
    custom ? "Our own quiz" : getGameByRoomKey(game)?.name, formatOf(format).name.toLowerCase(),
    option !== "all" && !(custom && race) && choice, level && levelName(level).toLowerCase(), race > 0 && `${race}-second race`,
  ].filter(Boolean).join(", ");
}

export default function TournamentScreen({ code }: { code: string }) {
  const { tournament, loaded, offline, busy, error, refresh, act } = useTournament(code);
  /** The game on screen. It stays until it's closed, so nobody misses the result. */
  const [game, setGame] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const [reporting, setReporting] = useState<Reportable | null>(null);
  const [ending, setEnding] = useState(false);
  useEffect(() => { forgetRoom(); }, []);
  useSoundOnMore("join", tournament?.players.length ?? 0);

  // Live and knockout games open by themselves when they begin.
  const room = tournament?.room ?? null;
  if (room && tournament?.format !== "anytime" && room !== closed && game === null) setGame(room);

  if (tournament && game) {
    return <TournamentGame key={game} code={game} format={tournament.format} onClose={() => { setClosed(game); setGame(null); void refresh(); }} />;
  }

  if (!loaded) {
    return (
      <main className="screen yellow" role="status" aria-label="Loading the tournament">
        <div className="skeleton" style={{ width: 48, height: 48 }} />
        <div className="skeleton" style={{ height: 90 }} />
        <div className="skeleton" style={{ height: 240 }} />
        <div className="skeleton" style={{ height: 180 }} />
      </main>
    );
  }

  if (!tournament) {
    return (
      <main className="screen lime message-screen">
        <GameTop href="/friends" label="Back" />
        <Sticker art="trophy" size={168} tilt={-6} />
        <h1>{offline ? "We can't reach the tournament" : "We can't find that tournament"}</h1>
        <p>{offline ? "Check your connection, then try again." : "Check the code, or ask for the link again."}</p>
        <div className="stack">
          {offline ? <button type="button" className="btn" onClick={() => void refresh()}>Try again</button> : <Link href="/friends" className="btn">Try another code</Link>}
        </div>
      </main>
    );
  }

  const { status, format, isHost, joined, players, custom, me, state } = tournament;
  const over = status === "finished" || status === "cancelled";
  const self = players.find((player) => player.id === me);
  const left = timeUntil(tournament.endsAt, tournament.serverNow);
  const here = players.filter((player) => player.here).length;
  const canPlay = !(custom && isHost);
  const waitingLobby = status === "lobby";

  async function play() {
    const next = tournament?.room ? tournament : await act(() => playTournament(code));
    if (next?.room) setGame(next.room);
  }

  const note = status === "cancelled" ? "This tournament was called off."
    : status === "finished" ? null
    : waitingLobby ? (format === "live" ? `Starts when ${isHost ? "you press" : `${tournament.host ?? "the host"} presses`} start.` : `The pairs are drawn when ${isHost ? "you're" : `${tournament.host ?? "the host"} is`} ready.`)
    : format === "anytime" ? `Open for ${left} more.`
    : format === "live" ? "Playing now." : null;

  return (
    <main className={`screen tournament ${status === "finished" ? "lime" : "yellow"}`}>
      <GameTop href="/friends" label="Back" />
      <header>
        <h1 className="big-title">{tournament.title}</h1>
        <p>{facts(tournament)}{tournament.host && !isHost && `. Hosted by ${tournament.host}`}.</p>
        {note && <p>{note}</p>}
      </header>

      {status === "finished" && <Champions tournament={tournament} />}
      {status === "finished" && self?.place && self.place > 1 && <p className="my-place"><strong>You came {ordinal(self.place)}</strong> out of {players.length}</p>}

      {/* What to do next always comes first. */}
      {format === "anytime" && status === "active" && canPlay && state !== "done" && (
        <div className="next-match">
          <h2>{state === "playing" ? "You're in the middle of it" : "Ready when you are"}</h2>
          <p>{state === "playing" ? "The clock is still running." : "You get one try, so pick a good moment."}</p>
          <button type="button" className="btn" disabled={busy} onClick={play}>{state === "playing" ? "Carry on" : busy ? "Getting ready" : "Play now"}</button>
        </div>
      )}
      {format === "anytime" && status === "active" && self?.state === "done" && self.place && (
        <p className="my-place"><strong>You&apos;re {ordinal(self.place)}</strong> so far. Come back when it ends to see who wins.</p>
      )}
      {format === "knockout" && status === "active" && !room && self && <NextMatch tournament={tournament} busy={busy} onReady={(ready) => act(() => readyForMatch(code, ready))} />}
      {format === "knockout" && status === "active" && room && <button type="button" className="btn" onClick={() => setGame(room)}>Back to my game</button>}
      {format === "live" && status === "active" && (room
        ? <button type="button" className="btn" onClick={() => setGame(room)}>Back to the game</button>
        : <p className="notice" role="status">{joined ? "This game started without you, but you can watch the scores." : "You can watch the scores here."}</p>)}
      {waitingLobby && !joined && canPlay && (
        <div className="next-match">
          <h2>{count(players.length, "player")} in so far</h2>
          <button type="button" className="btn" disabled={busy || players.length >= tournament.maxPlayers} onClick={() => act(() => joinTournament(code))}>{players.length >= tournament.maxPlayers ? "It's full" : busy ? "Joining" : "Join the tournament"}</button>
        </div>
      )}
      {waitingLobby && joined && !isHost && (
        <div className="next-match" role="status">
          <h2>You&apos;re in!</h2>
          <p>{format === "live" ? "Keep this page open. The game starts by itself." : "Come back when the pairs are drawn to play your first match."}</p>
        </div>
      )}

      {(waitingLobby || (format === "anytime" && status === "active")) && <Invite tournament={tournament} />}

      {format === "knockout" && <Bracket tournament={tournament} />}
      {!(format === "knockout" && status === "active") && <Players tournament={tournament} onTap={setReporting} />}

      {error && !waitingLobby && <p className="error" role="alert">{error}</p>}
      {offline && <p className="notice" role="status">You&apos;re offline. We&apos;ll catch up when you&apos;re back.</p>}

      {waitingLobby && isHost && (
        <div className="room-actions">
          {error && <p className="error" role="alert">{error}</p>}
          <p className="room-hint" role="status">{format === "live"
            ? (here < 2 ? "At least two players need this page open." : `${here} of ${players.length} are here. Only they will play.`)
            : (players.length < 2 ? "You need at least two players." : `${count(players.length, "player")} in. Nobody can join after the draw.`)}</p>
          <button type="button" className="btn" disabled={busy || (format === "live" ? here : players.length) < 2} onClick={() => act(() => startTournament(code))}>{format === "live" ? "Start for everyone" : "Draw the pairs"}</button>
        </div>
      )}
      {waitingLobby && error && !isHost && <p className="error" role="alert">{error}</p>}

      <div className="tournament-end">
        {over && <Link href="/tournaments/new" className="btn">Make {isHost ? "another" : "your own"} tournament</Link>}
        {waitingLobby && joined && <button type="button" className="text-button" disabled={busy} onClick={() => act(() => leaveTournament(code))}>{isHost ? "I'm hosting, not playing" : "Leave the tournament"}</button>}
        {isHost && !over && <button type="button" className="text-button" onClick={() => setEnding(true)}>{status === "active" && format === "anytime" ? "End it now" : "Call it off"}</button>}
      </div>

      {reporting && <ReportSheet key={reporting.id} player={reporting} onClose={() => setReporting(null)} />}
      {ending && (
        <Sheet label="End the tournament?" onClose={() => setEnding(false)}>
          <h2>{status === "active" && format === "anytime" ? "End it now?" : "Call it off?"}</h2>
          <p>{status === "active" && format === "anytime" ? "Whoever is in front wins, and nobody else can play." : "It stops for everyone, and there won't be a winner."}</p>
          <div className="stack">
            <button type="button" className="btn" onClick={() => setEnding(false)}>Keep it going</button>
            <button type="button" className="btn soft" disabled={busy} onClick={async () => { await act(() => endTournament(code)); setEnding(false); }}>{status === "active" && format === "anytime" ? "End it" : "Call it off"}</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function Champions({ tournament: { players, me } }: { tournament: Tournament }) {
  const winners = players.filter((player) => player.place === 1);
  const names = winners.map((player) => (player.id === me ? "You" : player.name));
  const title = winners.length === 0 ? "Nobody won this time"
    : winners.length > 3 ? `${winners.length} players share the win!`
    : `${new Intl.ListFormat("en").format(names)} ${winners.length > 1 || names[0] === "You" ? "win" : "wins"}!`;
  return <Winner avatars={winners.slice(0, 3).map((player) => player.avatar)} title={title} quiet />;
}

const STATES: Record<TournamentPlayer["state"], string> = { joined: "", playing: "Playing", done: "", out: "Out", missed: "Missed it" };

function scoreOf(tournament: Tournament, player: TournamentPlayer) {
  if (tournament.status === "lobby") return player.here ? "Here" : "Away";
  if (tournament.format === "knockout") return `${count(player.score ?? 0, "win")}`;
  if (tournament.format === "anytime" && player.state === "playing") return "Playing";
  if (player.score === null) return STATES[player.state];
  if (tournament.game === "word_guess") return player.score > 0 ? `In ${7 - player.score}` : "No luck";
  if (tournament.game === "memory_match") return count(player.score, "pair");
  if (tournament.game === "rock_paper_scissors") return count(player.score, "point");
  return `${player.score} right`;
}

function Players({ tournament, onTap }: { tournament: Tournament; onTap: (player: Reportable) => void }) {
  const { players, me, status, format } = tournament;
  const [all, setAll] = useState(false);
  if (players.length === 0) return <p className="section-note">{format === "anytime" ? "Nobody has played yet. Be the first on the table." : "Nobody has joined yet. Send the card to your group."}</p>;
  const shown = all ? players : players.filter((player, i) => i < 12 || player.id === me);
  return (
    <section aria-label="Players">
      <h2 className="section-title">{status === "lobby" ? count(players.length, "player") : status === "finished" ? "Final table" : "The table so far"}</h2>
      <ol className="standings">
        {shown.map((player) => (
          <li key={player.id} className={`${player.id === me ? "is-me" : ""} ${status === "lobby" && !player.here ? "away" : ""}`}>
            {status !== "lobby" && <b>{player.place ?? ""}</b>}
            <Avatar id={player.avatar} size={44} />
            {player.id === me ? <strong>You</strong>
              : <button type="button" className="player-name" aria-label={`${player.name}, more options`} onClick={() => onTap({ id: player.id, name: player.name, avatar: player.avatar })}><strong>{player.name}</strong></button>}
            <span>{scoreOf(tournament, player)}</span>
          </li>
        ))}
      </ol>
      {shown.length < players.length && <button type="button" className="btn plain" onClick={() => setAll(true)}>Show all {players.length}</button>}
    </section>
  );
}
