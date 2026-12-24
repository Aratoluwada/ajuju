"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cleanCode, createRoom, joinRoom, type Room } from "@/lib/rooms";

type Props = { gameName: string; roomKey: string };

export default function GameLobby({ gameName, roomKey }: Props) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<{ on: "create" | "join"; text: string } | null>(null);

  async function enter(on: "create" | "join", action: () => Promise<Room>) {
    setBusy(on);
    setError(null);
    try {
      const room = await action();
      router.push(`/room/${room.code}`);
    } catch (cause) {
      setError({ on, text: cause instanceof Error ? cause.message : "Something went wrong. Please try again." });
      setBusy(null);
    }
  }

  function join(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6) {
      setError({ on: "join", text: "Room codes have 6 letters or numbers." });
      return;
    }
    void enter("join", () => joinRoom(code));
  }

  return <>
    <div className="lobby-heading">
      <p className="kicker">SQUAD UP · {gameName.toUpperCase()}</p>
      <h1>Bring your<br /><em>people along.</em></h1>
      <p>Make a private room for your friends, or join theirs with a code.</p>
    </div>
    <div className="lobby-choice-grid">
      <article className="lobby-choice-card create">
        <p className="lobby-card-label">HOST A GAME</p>
        <h2>Create a room</h2>
        <p>You&apos;ll get a code and a link to send to your friends.</p>
        {error?.on === "create" && <p className="lobby-error" role="alert">{error.text}</p>}
        <button type="button" className="lobby-primary" disabled={busy !== null} onClick={() => enter("create", () => createRoom(roomKey))}>
          {busy === "create" ? "Making your room…" : "Create room"} <span>→</span>
        </button>
      </article>
      <form className="lobby-choice-card join" onSubmit={join}>
        <p className="lobby-card-label">GOT A CODE?</p>
        <h2>Join a room</h2>
        <p>Type the code your friend sent you.</p>
        <label htmlFor="lobby-code">ROOM CODE</label>
        <input id="lobby-code" value={code} onChange={(event) => { setCode(cleanCode(event.target.value)); setError(null); }} placeholder="AJ7K2P" autoComplete="off" autoCapitalize="characters" />
        {error?.on === "join" && <p className="lobby-error" role="alert">{error.text}</p>}
        <button type="submit" className="lobby-secondary" disabled={busy !== null}>{busy === "join" ? "Joining…" : "Join room"} <span>→</span></button>
      </form>
    </div>
  </>;
}
