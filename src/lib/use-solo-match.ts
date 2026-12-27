"use client";

import { useCallback, useEffect, useState } from "react";
import { getRoom, playMove, startSolo, type Room } from "@/lib/rooms";

const messageOf = (cause: unknown) => (cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
/** The server allows 2 extra seconds for an answer sent over a slow connection. */
const AFTER_DEADLINE_MS = 2_200;

/** A game played alone, with every answer checked by the server. */
export function useSoloMatch(game: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const accept = useCallback((next: Room | null) => {
    if (!next?.match) return;
    setClockOffset(Date.now() - new Date(next.serverNow).getTime());
    // Replies can arrive out of order. Keep the newest.
    setRoom((current) => (current?.match?.id === next.match!.id && current.match.version > next.match!.version ? current : next));
  }, []);

  const match = room?.match ?? null;
  const code = room?.code;
  const active = match?.status === "active";

  const refresh = useCallback(async () => {
    if (!code) return;
    try { accept(await getRoom(code)); setError(""); } catch (cause) { setError(messageOf(cause)); }
  }, [accept, code]);

  // Asks the server to close the question when its time is up.
  const deadlineAt = active && match.state.phase !== "reveal" ? match.deadlineAt : null;
  useEffect(() => {
    if (!deadlineAt) return;
    const wait = new Date(deadlineAt).getTime() - (Date.now() - clockOffset) + AFTER_DEADLINE_MS;
    const timer = window.setTimeout(refresh, Math.max(wait, 400));
    return () => window.clearTimeout(timer);
  }, [deadlineAt, clockOffset, refresh]);

  useEffect(() => {
    if (!active) return;
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [active, refresh]);

  async function start(option: string | null, level: number, race = 0) {
    setBusy(true);
    setError("");
    try {
      const next = await startSolo(game, option, level, race);
      setRoom(null);
      accept(next);
      return true;
    } catch (cause) { setError(messageOf(cause)); return false; }
    finally { setBusy(false); }
  }

  const matchId = match?.id;
  const move = useCallback(async (value: Record<string, unknown>) => {
    if (!code || !matchId) return false;
    setError("");
    try { accept(await playMove(code, matchId, value)); return true; }
    catch (cause) { setError(messageOf(cause)); return false; }
  }, [accept, code, matchId]);

  return { room, match, me: room?.me ?? "", clockOffset, busy, error, start, move };
}
