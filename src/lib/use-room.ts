"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getRoom, leaveRoom, type Room } from "@/lib/rooms";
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

/** Keeps a room up to date for as long as the screen is open. */
export function useRoom(code: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [wasMember, setWasMember] = useState(false);
  const [live, setLive] = useState(false);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [clockOffset, setClockOffset] = useState(0);
  const leaving = useRef(false);

  const accept = useCallback((next: Room | null) => {
    if (leaving.current) return;
    // Replies can arrive out of order. Keep the newest.
    setRoom((current) => (next && current && isOlder(next, current) ? current : next));
    if (next) {
      setWasMember(true);
      setClockOffset(Date.now() - new Date(next.serverNow).getTime());
    }
    setLoaded(true);
    setOffline(false);
  }, []);

  const refresh = useCallback(async () => {
    try { accept(await getRoom(code)); }
    catch { setOffline(true); setLoaded(true); }
  }, [accept, code]);

  useEffect(() => {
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
  const reveal = room?.match?.state.phase === "reveal";
  const crowd = (room?.match?.state.players.length ?? 0) > 8;
  useEffect(() => {
    if (!deadlineAt) return;
    // In a big group, not everyone should ask in the same instant.
    const wait = new Date(deadlineAt).getTime() - (Date.now() - clockOffset) + (reveal ? AFTER_REVEAL_MS : AFTER_DEADLINE_MS) + (crowd ? Math.random() * 600 : 0);
    const timer = window.setTimeout(refresh, Math.max(wait, 400));
    return () => window.clearTimeout(timer);
  }, [deadlineAt, reveal, crowd, clockOffset, refresh]);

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

  /** True once the player has left. */
  async function leave() {
    setBusy(true);
    setError("");
    leaving.current = true;
    try {
      await leaveRoom(code);
      return true;
    } catch (cause) {
      leaving.current = false;
      setError(messageOf(cause));
      setBusy(false);
      return false;
    }
  }

  return { room, loaded, wasMember, open, playing, offline, busy, error, setError, clockOffset, refresh, act, leave };
}
