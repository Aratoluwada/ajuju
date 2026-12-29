"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPackRoom, createRoom, joinRoom, type Room } from "@/lib/rooms";
import { usePlayer } from "@/lib/player";
import { getCard } from "@/lib/tournaments";

/** Starts or joins a room, and asks guests to make an account first. */
export function useRoomEntry() {
  const router = useRouter();
  const { status } = usePlayer();
  /** The game being started, or "join". */
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [needsAccount, setNeedsAccount] = useState(false);

  async function enter(key: string, action: () => Promise<Room>) {
    setBusy(key);
    setError("");
    try {
      const room = await action();
      router.push(`/room/${room.code}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  }

  return {
    busy,
    error,
    setError,
    needsAccount,
    closeAccount: () => setNeedsAccount(false),
    start: (roomKey: string) => (status === "guest" ? setNeedsAccount(true) : void enter(roomKey, () => createRoom(roomKey))),
    startPack: (id: string) => (status === "guest" ? setNeedsAccount(true) : void enter(id, () => createPackRoom(id))),
    askForAccount: () => setNeedsAccount(true),
    join: async (code: string) => {
      if (code.length !== 6) { setError("Codes have 6 letters or numbers."); return; }
      setBusy("join");
      setError("");
      // The same box takes codes for rooms and for tournaments.
      if (await getCard(code).catch(() => null)) { router.push(`/t/${code}`); return; }
      // The room page explains accounts to guests and remembers the invite.
      if (status === "guest") router.push(`/room/${code}`);
      else void enter("join", () => joinRoom(code));
    },
  };
}
