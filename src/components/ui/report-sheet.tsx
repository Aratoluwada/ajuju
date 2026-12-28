"use client";

import { useState } from "react";
import { call } from "@/lib/rooms";
import { Avatar } from "./art";
import { Sheet } from "./account-sheet";

const REASONS = [
  { reason: "inappropriate_name", label: "Rude or unsafe nickname" },
  { reason: "cheating", label: "Cheating" },
  { reason: "harassment", label: "Being mean to people" },
  { reason: "other", label: "Something else" },
] as const;

export type Reportable = { id: string; name: string; avatar: number };

/** Opens when someone taps another player. */
export default function ReportSheet({ player, onClose }: { player: Reportable; onClose: () => void }) {
  const [stage, setStage] = useState<"player" | "reasons" | "sent">("player");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(reason: string) {
    setBusy(true);
    setError("");
    try {
      await call<null>("report_player", { p_user: player.id, p_reason: reason });
      setStage("sent");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  return (
    <Sheet label={player.name} onClose={onClose}>
      {stage !== "reasons" && <Avatar id={player.avatar} size={112} />}
      <h2>{stage === "player" ? player.name : stage === "reasons" ? `Why are you reporting ${player.name}?` : "Thanks for telling us"}</h2>
      {stage === "sent" && <p>We&apos;ll look into it. {player.name} won&apos;t know it was you.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack">
        {stage === "reasons" && REASONS.map(({ reason, label }) => <button key={reason} type="button" className="btn soft" disabled={busy} onClick={() => send(reason)}>{label}</button>)}
        {stage === "player" && <button type="button" className="btn soft" onClick={() => setStage("reasons")}>Report this player</button>}
        <button type="button" className={`btn ${stage === "sent" ? "" : "plain"}`} onClick={onClose}>{stage === "sent" ? "Done" : "Close"}</button>
      </div>
    </Sheet>
  );
}
