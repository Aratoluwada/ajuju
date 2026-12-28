"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getGameByRoomKey } from "@/lib/content/games";
import { ROOM_OPTIONS } from "@/lib/content/room-options";
import { LEVELS } from "@/lib/games/levels";
import MatchBoard from "@/components/online/match-board";
import { Sheet } from "@/components/ui/account-sheet";
import { Avatar, Sticker } from "@/components/ui/art";
import GameTop from "@/components/ui/game-top";
import Icon from "@/components/ui/icon";
import ReportSheet, { type Reportable } from "@/components/ui/report-sheet";
import { forgetRoom, getRoom, joinRoom, leaveRoom, playMove, setReady, setRoomLevel, setRoomOption, setRoomRace, startRoom, type Room } from "@/lib/rooms";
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

type RoomChoiceProps = { label: string; value: string; choices: { value: string; label: string }[]; editable: boolean; disabled: boolean; onChange: (value: string) => void };

/** Something the host picks and everyone else can see. */
function RoomChoice({ label, value, choices, editable, disabled, onChange }: RoomChoiceProps) {
  if (!editable) return <p className="room-option"><span>{label}</span><strong>{choices.find((choice) => choice.value === value)?.label}</strong></p>;
  return (
    <label className="room-option">
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
      </select>
    </label>
  );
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
  const [reporting, setReporting] = useState<Reportable | null>(null);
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

  async function leave() {
    setBusy(true);
    setError("");
    leaving.current = true;
    try {
      await leaveRoom(code);
      router.replace("/friends");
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
      <main className="screen yellow" role="status" aria-label="Loading the room">
        <div className="skeleton" style={{ width: 48, height: 48 }} />
        <div className="skeleton" style={{ height: 210 }} />
        <div className="skeleton" style={{ height: 240 }} />
      </main>
    );
  }

  if (!room) {
    return (
      <main className="screen lime message-screen">
        <GameTop href="/friends" label="Back" />
        <Sticker art="drum" size={176} tilt={-6} />
        <h1>{offline ? "We can't reach the room" : wasMember ? "You're no longer in this room" : "Ready to join?"}</h1>
        <p>{offline ? "Check your connection, then try again." : wasMember ? "Players who are away for 5 minutes lose their place." : "Your friends are waiting for you."}</p>
        <p>Room code <strong className="code-chip">{code}</strong></p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="stack">
          {offline
            ? <button type="button" className="btn" onClick={() => void refresh()}>Try again</button>
            : <button type="button" className="btn" disabled={busy} onClick={() => act(() => joinRoom(code))}>{busy ? "Joining" : wasMember ? "Join again" : "Join room"}</button>}
        </div>
      </main>
    );
  }

  if (!open) {
    return (
      <main className="screen lime message-screen">
        <GameTop href="/friends" label="Back" />
        <Sticker art={game?.sticker ?? "drum"} size={176} tilt={-6} />
        <h1>This room has closed</h1>
        <p>Rooms close 15 minutes after the last player visits.</p>
        <div className="stack">
          <Link className="btn" href="/friends">Start a new room</Link>
          <Link className="btn plain" href="/">Back to games</Link>
        </div>
      </main>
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

  const hint = others.length === 0 ? "Send the link or the code. You need at least one friend to start."
    : me?.isHost ? (waitingFor.length > 0 ? `Waiting for ${names(waitingFor)}` : "Everyone is ready")
    : me?.isReady ? `Waiting for ${host?.displayName ?? "the host"} to start`
    : "Tap the button when you're ready to play";

  const notices = <>
    {offline && <p className="notice" role="status">You&apos;re offline. We&apos;ll catch up when you&apos;re back.</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </>;

  const board = match && (
    <MatchBoard
      key={match.id}
      match={match}
      me={room.me}
      members={room.members}
      clockOffset={clockOffset}
      onMove={(move) => act(() => playMove(code, match.id, move))}
      onLeave={() => setConfirmLeave(true)}
    />
  );

  if (playing) {
    return (
      <main className={`screen board ${room.game === "tic_tac_toe" ? "pink" : `pale ${game?.tone ?? "blue"}`}`}>
        {board}
        {notices}
        {confirmLeave && (
          <Sheet label="Leave the match?" onClose={() => setConfirmLeave(false)}>
            <h2>Leave the match?</h2>
            <p>{room.match?.state.players.length === 2 ? "If you leave now, your friend wins." : "You can't come back until this match ends."}</p>
            <div className="stack">
              <button type="button" className="btn" onClick={() => setConfirmLeave(false)}>Keep playing</button>
              <button type="button" className="btn soft" disabled={busy} onClick={leave}>Leave anyway</button>
            </div>
          </Sheet>
        )}
      </main>
    );
  }

  const full = room.members.length >= room.maxPlayers;
  // Straight after a match, the same players only need the button to go again.
  const showLobby = !match || others.length === 0;

  return (
    <main className={`screen ${match ? "lime" : "yellow"}`}>
      <header className="game-top">
        <button type="button" className="round-button" aria-label="Leave the room" disabled={busy} onClick={leave}><Icon name="back" /></button>
        <h2>{room.pack ?? game?.name}</h2>
        {!match && <Sticker art={game?.sticker ?? "drum"} size={56} tilt={6} />}
      </header>
      {board}
      {showLobby && !full && (
        <div className="room-code">
          <small>Friends can join with this code</small>
          <strong aria-label={room.code.split("").join(" ")}>{room.code}</strong>
          <button type="button" className="btn" onClick={() => share("link")}>Share link</button>
          <button type="button" className="text-button" onClick={() => share("code")}><span aria-live="polite">{shared || "Copy the code"}</span></button>
        </div>
      )}
      {showLobby && (
        <ul className="room-players">
          {room.members.map((member) => {
            const state = member.isAway ? "Away" : member.isHost ? "Host" : member.isReady ? "Ready" : "Not ready";
            return (
              <li key={member.userId}>
                <Avatar id={member.avatar} size={room.members.length > 4 ? 76 : 100} className={`ring ${member.isAway ? "dim" : ""}`} />
                {member.userId === room.me
                  ? <strong>{member.displayName} (you)</strong>
                  : <button type="button" className="player-name" aria-label={`${member.displayName}, more options`} onClick={() => setReporting({ id: member.userId, name: member.displayName, avatar: member.avatar })}><strong>{member.displayName}</strong></button>}
                <small className={state.toLowerCase().replace(" ", "-")}>{state}</small>
              </li>
            );
          })}
        </ul>
      )}
      <div className="room-options">
        {roomOption && !(room.pack && room.race) && <RoomChoice label={roomOption.label} value={room.option ?? ""} choices={roomOption.choices} editable={Boolean(me?.isHost)} disabled={busy} onChange={(value) => act(() => setRoomOption(code, value))} />}
        {room.level !== null && <RoomChoice label="Level" value={String(room.level)} choices={LEVELS.map(({ level, name }) => ({ value: String(level), label: name }))} editable={Boolean(me?.isHost)} disabled={busy} onChange={(value) => act(() => setRoomLevel(code, Number(value)))} />}
        {room.race !== null && <RoomChoice label="Race against time" value={String(room.race)} choices={[{ value: "0", label: "Off" }, { value: "30", label: "30 seconds" }, { value: "60", label: "60 seconds" }]} editable={Boolean(me?.isHost)} disabled={busy} onChange={(value) => act(() => setRoomRace(code, Number(value)))} />}
      </div>
      {reporting && <ReportSheet key={reporting.id} player={reporting} onClose={() => setReporting(null)} />}
      <div className="room-actions">
        {notices}
        <p className="room-hint" role="status">{hint}</p>
        {me?.isHost
          ? <button type="button" className="btn" disabled={!canStart || busy} onClick={() => act(() => startRoom(code))}>{match ? "Play again" : "Start game"}</button>
          : <button type="button" className={`btn ${me?.isReady ? "soft" : ""}`} disabled={busy} onClick={() => act(() => setReady(code, !me?.isReady))}>{me?.isReady ? "I'm not ready" : match ? "Play again" : "I'm ready"}</button>}
      </div>
    </main>
  );
}
