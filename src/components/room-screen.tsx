"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getGameByRoomKey } from "@/lib/content/games";
import { ROOM_OPTIONS } from "@/lib/content/room-options";
import MatchBoard from "@/components/online/match-board";
import { forgetRoom, getRoom, joinRoom, leaveRoom, playMove, setReady, setRoomOption, startRoom, type Room } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/client";

// Each refresh also tells the room we're still here, so keep both under the
// 45 seconds after which a player shows as away.
const REFRESH_LIVE_MS = 20_000;
const REFRESH_FALLBACK_MS = 4_000;
const REFRESH_FALLBACK_PLAYING_MS = 2_000;
// The server waits 2 extra seconds before a turn or question ends, but moves on
// from a revealed answer straight away.
const AFTER_DEADLINE_MS = 2_200;
const AFTER_REVEAL_MS = 150;

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : "Something went wrong. Please try again.");

function isOlder(next: Room, current: Room) {
  if (next.version !== current.version) return next.version < current.version;
  return next.match?.id === current.match?.id && (next.match?.version ?? 0) < (current.match?.version ?? 0);
}

function countryName(code: string | null) {
  if (!code || code.trim() === "ZZ") return null;
  try { return new Intl.DisplayNames("en", { type: "region" }).of(code.trim()) ?? null; } catch { return null; }
}

export default function RoomScreen({ code }: { code: string }) {
  const router = useRouter();
  const [room, setRoom] = useState<Room | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [wasMember, setWasMember] = useState(false);
  const [live, setLive] = useState(false);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shared, setShared] = useState("");
  const [clockOffset, setClockOffset] = useState(0);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const leaving = useRef(false);

  const accept = useCallback((next: Room | null) => {
    if (leaving.current) return;
    // Replies can arrive out of order. Keep the newest.
    setRoom((current) => (next && current && isOlder(next, current) ? current : next));
    if (next) {
      setWasMember(true);
      setClockOffset(Date.now() - new Date(next.serverNow).getTime());
      if (next.status !== "active") setConfirmLeave(false);
    }
    setLoaded(true);
    setOffline(false);
  }, []);

  const refresh = useCallback(async () => {
    try { accept(await getRoom(code)); }
    catch { setOffline(true); setLoaded(true); }
  }, [accept, code]);

  useEffect(() => {
    forgetRoom();
    const first = window.setTimeout(refresh, 0);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [refresh]);

  const inRoom = room !== null;
  const open = room?.status === "lobby" || room?.status === "active";
  const playing = room?.status === "active";
  useEffect(() => {
    if (!inRoom || !open) return;
    const timer = window.setInterval(refresh, live ? REFRESH_LIVE_MS : playing ? REFRESH_FALLBACK_PLAYING_MS : REFRESH_FALLBACK_MS);
    return () => window.clearInterval(timer);
  }, [inRoom, open, playing, live, refresh]);

  // Asks the server to settle the match when a turn runs out.
  const deadlineAt = playing ? room?.match?.deadlineAt : null;
  const afterDeadline = room?.match?.state.phase === "reveal" ? AFTER_REVEAL_MS : AFTER_DEADLINE_MS;
  useEffect(() => {
    if (!deadlineAt) return;
    const wait = new Date(deadlineAt).getTime() - (Date.now() - clockOffset) + afterDeadline;
    const timer = window.setTimeout(refresh, Math.max(wait, 400));
    return () => window.clearTimeout(timer);
  }, [deadlineAt, afterDeadline, clockOffset, refresh]);

  // Realtime only says "something changed". The room itself comes from getRoom.
  const roomId = room?.id;
  useEffect(() => {
    if (!roomId) return;
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.realtime.setAuth().then(() => {
      if (!active) return;
      channel = supabase
        .channel(`room-${roomId}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, () => { void refresh(); })
        .subscribe((status) => {
          if (!active) return;
          setLive(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") void refresh();
        });
    });
    return () => {
      active = false;
      setLive(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [roomId, refresh]);

  async function act(action: () => Promise<Room>) {
    setBusy(true);
    setError("");
    try { accept(await action()); return true; }
    catch (cause) { setError(messageOf(cause)); void refresh(); return false; }
    finally { setBusy(false); }
  }

  const game = room ? getGameByRoomKey(room.game) : undefined;
  const lobbyPath = game ? `/lobby/${game.id}` : "/";

  async function leave() {
    setBusy(true);
    setError("");
    leaving.current = true;
    try {
      await leaveRoom(code);
      router.replace(lobbyPath);
    } catch (cause) {
      leaving.current = false;
      setError(messageOf(cause));
      setBusy(false);
    }
  }

  async function share(kind: "link" | "code") {
    const url = `${window.location.origin}/room/${code}`;
    try {
      if (kind === "link" && navigator.share) {
        await navigator.share({ title: "Play with me on Ajuju", text: `Join my ${game?.name ?? "Ajuju"} room. The code is ${code}.`, url });
        return;
      }
      await navigator.clipboard.writeText(kind === "link" ? url : code);
      setShared(kind === "link" ? "Link copied" : "Code copied");
      window.setTimeout(() => setShared(""), 2000);
    } catch (cause) {
      // Closing the share sheet isn't a problem worth reporting.
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(`Copying isn't available here. Your code is ${code}.`);
    }
  }

  if (!loaded) {
    return (
      <div className="lobby-room" role="status" aria-label="Loading the room">
        <div className="lobby-skeleton wide" /><div className="lobby-skeleton" /><div className="lobby-skeleton" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="lobby-room lobby-message">
        <h1>{offline ? "We can't reach the room." : wasMember ? "You're no longer in this room." : "Ready to join?"}</h1>
        <p>{offline ? "Check your connection, then try again." : wasMember ? "Players who are away for 5 minutes lose their place." : "Your friends are waiting for you."}</p>
        <p>Room code: <strong>{code}</strong></p>
        {error && <p className="lobby-error" role="alert">{error}</p>}
        <div className="lobby-message-actions">
          {offline
            ? <button type="button" className="lobby-primary" onClick={() => void refresh()}>Try again</button>
            : <button type="button" className="lobby-primary" disabled={busy} onClick={() => act(() => joinRoom(code))}>{busy ? "Joining…" : wasMember ? "Join again" : "Join room"}</button>}
          <Link className="lobby-secondary" href="/">Back to games</Link>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="lobby-room lobby-message">
        <h1>This room has closed.</h1>
        <p>Rooms close 15 minutes after the last player visits.</p>
        <div className="lobby-message-actions">
          <Link className="lobby-primary" href={lobbyPath}>Make a new room</Link>
          <Link className="lobby-secondary" href="/">Back to games</Link>
        </div>
      </div>
    );
  }

  const me = room.members.find((member) => member.userId === room.me);
  const others = room.members.filter((member) => member.userId !== room.me);
  // A finished match stays on screen until someone who wasn't in it joins.
  const match = playing || room.members.every((member) => room.match?.state.players.includes(member.userId)) ? room.match : null;
  const waitingFor = others.filter((member) => !member.isReady || member.isAway);
  const host = room.members.find((member) => member.isHost);
  const canStart = Boolean(me?.isHost) && others.length > 0 && waitingFor.length === 0;
  const roomOption = ROOM_OPTIONS[room.game];
  const names = (members: typeof others) => new Intl.ListFormat("en").format(members.map((member) => member.displayName));

  const hint = others.length === 0 ? "Share the code or link. You need at least one friend to start."
    : me?.isHost ? (waitingFor.length > 0 ? `Waiting for ${names(waitingFor)}.` : "Everyone is ready. Start when you like.")
    : me?.isReady ? `Waiting for ${host?.displayName ?? "the host"} to start.`
    : "Tap the button when you're ready to play.";

  return <>
    <div className="lobby-heading compact">
      <p className="kicker">{game?.name.toUpperCase()}</p>
      {!playing && <h1>{match ? "Play again?" : "Your room."}</h1>}
    </div>
    <div className="lobby-room">
      {offline && <p className="lobby-demo-note" role="status">You&apos;re offline. We&apos;ll catch up when you&apos;re back.</p>}
      {match && (
        <MatchBoard
          key={match.id}
          match={match}
          me={room.me}
          members={room.members}
          clockOffset={clockOffset}
          onMove={(move) => act(() => playMove(code, match.id, move))}
        />
      )}
      {!playing && room.members.length < room.maxPlayers && (
        <div className="lobby-room-top">
          <div><p className="lobby-card-label">ROOM CODE</p><div className="lobby-code">{room.code}</div></div>
          <div className="lobby-share">
            <button type="button" className="lobby-copy" onClick={() => share("link")}>Share link</button>
            <button type="button" className="lobby-copy" onClick={() => share("code")}>Copy code</button>
            <span role="status">{shared}</span>
          </div>
        </div>
      )}
      {!playing && <>{!(match && others.length > 0) && <><div className="lobby-players-head"><h2>Who&apos;s playing?</h2><span>{room.members.length} / {room.maxPlayers} PLAYERS</span></div>
      <ul className="lobby-player-list">
        {room.members.map((member) => (
          <li className="lobby-player" key={member.userId}>
            <div className="lobby-avatar" aria-hidden="true">{member.displayName.slice(0, 1).toUpperCase()}</div>
            <div className="lobby-player-name">
              <strong>{member.displayName}{member.userId === room.me ? " (you)" : ""}</strong>
              <small>{[`@${member.username}`, countryName(member.countryCode)].filter(Boolean).join(" · ")}</small>
            </div>
            <span className={`lobby-ready ${member.isAway ? "" : member.isHost ? "is-host" : member.isReady ? "is-ready" : ""}`}>
              {member.isAway ? "AWAY" : member.isHost ? "HOST" : member.isReady ? "READY" : "NOT READY"}
            </span>
          </li>
        ))}
      </ul></>}
        {roomOption && (me?.isHost
          ? <label className="lobby-option">{roomOption.label}
            <select value={room.option ?? ""} disabled={busy} onChange={(event) => act(() => setRoomOption(code, event.target.value))}>
              {roomOption.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
            </select>
          </label>
          : <p className="lobby-option">{roomOption.label} <strong>{roomOption.choices.find((choice) => choice.value === room.option)?.label}</strong></p>)}
        <p className="lobby-waiting-hint" role="status">{hint}</p>
        {me?.isHost
          ? <button type="button" className="lobby-start" disabled={!canStart || busy} onClick={() => act(() => startRoom(code))}>{match ? "Play again" : "Start game"} <span>→</span></button>
          : <button type="button" className={`lobby-start ${me?.isReady ? "is-ready" : ""}`} disabled={busy} onClick={() => act(() => setReady(code, !me?.isReady))}>{me?.isReady ? "I'm not ready" : match ? "Play again" : "I'm ready"}</button>}
      </>}
      {error && <p className="lobby-error" role="alert">{error}</p>}
      {playing && confirmLeave
        ? <div className="online-leave" role="alertdialog" aria-label="Leave the match?">
          <p>{room.match?.state.players.length === 2 ? "If you leave now, your friend wins." : "You can't come back until this match ends."}</p>
          <button type="button" className="lobby-secondary" onClick={() => setConfirmLeave(false)}>Keep playing</button>
          <button type="button" className="lobby-leave" disabled={busy} onClick={leave}>Leave anyway</button>
        </div>
        : <button type="button" className="lobby-leave" disabled={busy && !playing} onClick={playing ? () => setConfirmLeave(true) : leave}>{playing ? "Leave match" : "Leave room"}</button>}
    </div>
  </>;
}
