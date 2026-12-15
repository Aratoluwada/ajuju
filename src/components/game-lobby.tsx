"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = { gameId: string; gameName: string };
type LobbyPlayer = { name: string; initials: string; host: boolean; ready: boolean; empty?: boolean };
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeRoomCode() { return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join(""); }

export default function GameLobby({ gameId, gameName }: Props) {
  const router = useRouter();
  const [screen, setScreen] = useState<"choose" | "waiting">("choose");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [isHost, setIsHost] = useState(true);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const players: LobbyPlayer[] = [
    { name: "You", initials: "Y", host: isHost, ready },
    { name: "Waiting for player", initials: "＋", host: false, ready: false, empty: true },
  ];
  const maxPlayers = gameId === "tic" ? 2 : 8;

  const createRoom = () => { setRoomCode(makeRoomCode()); setIsHost(true); setReady(false); setError(""); setScreen("waiting"); };
  const joinRoom = () => {
    const normalized = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (normalized.length !== 6) { setError("Enter a valid 6-character room code."); return; }
    setRoomCode(normalized); setIsHost(false); setReady(false);
    setError("Demo preview: room codes are not connected to live rooms yet."); setScreen("waiting");
  };
  const copyCode = async () => {
    try { await navigator.clipboard.writeText(roomCode); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setCopied(false); setError("Copy isn't available in this browser. You can select the code and copy it."); }
  };

  return (
    <main className="lobby-page" data-game={gameId}>
      <header className="lobby-header">
        <button className="lobby-back" onClick={() => router.push("/")}>← All games</button>
        <span className="lobby-brand">ajuju<span>✳</span></span>
        <span className="lobby-phase">FRIENDS MODE</span>
      </header>
      <section className="lobby-main">
        <div className="lobby-heading">
          <p className="kicker">SQUAD UP · {gameName.toUpperCase()}</p>
          <h1>{screen === "choose" ? <>Bring your<br/><em>people along.</em></> : <>The room is<br/><em>almost ready.</em></>}</h1>
          <p>{screen === "choose" ? "Create a private room for your friends or join one with a room code." : "Your game room is set up. Invite your people and get everyone ready."}</p>
        </div>
        {screen === "choose" ? (
          <div className="lobby-choice-grid">
            <article className="lobby-choice-card create">
              <span className="lobby-choice-icon">✳</span><p className="lobby-card-label">HOST A GAME</p><h2>Create a room</h2>
              <p>Start a room and invite friends with a code. You'll be the host.</p>
              <button className="lobby-primary" onClick={createRoom}>Create room <span>→</span></button>
            </article>
            <article className="lobby-choice-card join">
              <span className="lobby-choice-icon">↗</span><p className="lobby-card-label">GOT AN INVITE?</p><h2>Join a room</h2>
              <p>Enter the six-character code your friend shared with you.</p>
              <label htmlFor="lobby-code">ROOM CODE</label>
              <input id="lobby-code" value={joinCode} onChange={(event) => { setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)); setError(""); }} placeholder="E.G. AJ7K2P" maxLength={6} autoComplete="off" />
              {error && <p className="lobby-error">{error}</p>}
              <button className="lobby-secondary" onClick={joinRoom}>Join room <span>→</span></button>
            </article>
          </div>
        ) : (
          <div className="lobby-room">
            <div className="lobby-room-top"><div><p className="lobby-card-label">YOUR ROOM CODE</p><div className="lobby-code">{roomCode}</div></div><button className="lobby-copy" onClick={copyCode}>{copied ? "✓ Copied" : "Copy code"}</button></div>
            <div className="lobby-invite-note"><span>✉</span><p>Send this code to your friends so they can join your game.</p></div>
            <div className="lobby-players-head"><div><p className="lobby-card-label">PLAYERS IN ROOM</p><h2>Who's playing?</h2></div><span>1 / {gameId === "tic" ? 2 : 8} PLAYERS</span></div>
            <div className="lobby-player-list">
              {players.map((player, index) => <div className={"lobby-player" + (player.empty ? " empty" : "")} key={index}><div className="lobby-avatar">{player.initials}</div><div className="lobby-player-name"><strong>{player.name}</strong><small>{player.host ? "ROOM HOST" : player.empty ? "SHARE THE CODE TO INVITE" : "PLAYER"}</small></div>{player.host && <span className="lobby-host-tag">HOST</span>}{!player.empty && <span className={"lobby-ready" + (player.ready ? " is-ready" : "")}>{player.ready ? "READY" : "NOT READY"}</span>}</div>)}
            </div>
            <div className="lobby-room-actions"><button className="lobby-leave" onClick={() => { setScreen("choose"); setReady(false); setError(""); }}>← Leave room</button><button className="lobby-ready-button" onClick={() => setReady((value) => !value)}>{ready ? "I'm not ready" : "I'm ready"} <span>✓</span></button></div>
            <button className="lobby-start" disabled title="Real multiplayer starts when the backend is connected.">Start game <span>→</span></button>
            <p className="lobby-waiting-hint">Waiting for at least one friend to join. The host can start once everyone is ready.</p>
            {error && <p className="lobby-demo-note">{error}</p>}
          </div>
        )}
        <div className="lobby-demo-banner"><span>ⓘ</span><p><strong>Prototype preview.</strong> Room screens and controls are interactive, but rooms aren't live or shared between devices until the backend is connected.</p></div>
      </section>
    </main>
  );
}
