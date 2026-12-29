"use client";

import { Avatar } from "@/components/ui/art";
import { roundName, timeUntil, type Tournament, type TournamentMatch, type TournamentPlayer } from "@/lib/tournaments";

const HOW: Record<string, string> = { coin: "Decided by a coin toss", walkover: "The other player didn't show up", bye: "Straight through" };

/** Every pair in every round, latest round first. */
export function Bracket({ tournament }: { tournament: Tournament }) {
  const { matches, rounds, me } = tournament;
  if (!matches) return null;
  const people = new Map(tournament.players.map((player) => [player.id, player]));
  const order = [...new Set(matches.map((match) => match.round))].sort((a, b) => b - a);

  return <>
    {order.map((round) => (
      <section key={round} className="bracket" aria-label={roundName(round, rounds)}>
        <h2 className="section-title">{roundName(round, rounds)}</h2>
        <ul>
          {matches.filter((match) => match.round === round).map((match) => {
            const mine = match.a === me || match.b === me;
            const note = match.status === "playing" ? "Playing now" : match.status === "done"
              ? (match.decided === "walkover" && !match.winner ? "Nobody showed up" : HOW[match.decided ?? ""]) : match.draws > 0 ? "It was a draw, so they play again" : "";
            return (
              <li key={match.slot} className={mine ? "is-mine" : ""}>
                <Side id={match.a} match={match} people={people} me={me} />
                <Side id={match.b} match={match} people={people} me={me} />
                {note && <small>{note}</small>}
              </li>
            );
          })}
        </ul>
      </section>
    ))}
  </>;
}

function Side({ id, match, people, me }: { id: string | null; match: TournamentMatch; people: Map<string, TournamentPlayer>; me: string }) {
  const player = id ? people.get(id) : undefined;
  // An empty place needs no line of its own.
  if (!player) return null;
  const done = match.status === "done";
  return (
    <div className={done ? (match.winner === id ? "through" : "out") : ""}>
      <Avatar id={player.avatar} size={36} />
      <strong>{id === me ? "You" : player.name}</strong>
      {done && match.winner === id && <span>Won</span>}
      {!done && match.status === "pending" && player.ready && <span>Ready</span>}
    </div>
  );
}

type NextProps = { tournament: Tournament; busy: boolean; onReady: (ready: boolean) => void };

/** Who I play next, and whether they're here. */
export function NextMatch({ tournament, busy, onReady }: NextProps) {
  const { matches, me, round, rounds, players, roundEndsAt, serverNow } = tournament;
  const match = matches?.find((item) => item.round === round && (item.a === me || item.b === me));
  const self = players.find((player) => player.id === me);
  if (!self || self.state === "out") return null;

  if (!match || match.status === "done") {
    return <div className="next-match"><p>You&apos;re through!</p><h2>Waiting for the next round</h2><p>We&apos;ll draw it as soon as the others finish. Keep this page open or come back later.</p></div>;
  }
  const rival = players.find((player) => player.id === (match.a === me ? match.b : match.a));
  return (
    <div className="next-match">
      <p>{roundName(round, rounds)}{match.draws > 0 && ". It was a draw, so you play again"}</p>
      <div className="next-faces"><Avatar id={self.avatar} size={96} className={`ring ${self.ready ? "done" : ""}`} /><span>vs</span><Avatar id={rival?.avatar ?? 0} size={96} className={`ring ${rival?.ready ? "done" : ""}`} /></div>
      <h2>You play {rival?.name ?? "someone new"}</h2>
      <p role="status">{self.ready ? (rival?.here ? `Waiting for ${rival.name} to tap ready.` : `${rival?.name ?? "They"} isn't here yet. Tell them in the group chat.`)
        : rival?.ready ? `${rival.name} is ready and waiting for you.` : "The game starts once you've both tapped ready."}</p>
      <button type="button" className={`btn ${self.ready ? "soft" : ""}`} disabled={busy} onClick={() => onReady(!self.ready)}>{self.ready ? "I'm not ready" : "I'm ready"}</button>
      {roundEndsAt && <small>Play within {timeUntil(roundEndsAt, serverNow)}. If only one of you shows up, they go through.</small>}
    </div>
  );
}
