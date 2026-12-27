"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/account-sheet";
import Choice from "@/components/ui/choice";
import LevelPicker from "@/components/ui/level-picker";
import { levelName, type Level } from "@/lib/games/levels";
import { questionRequest } from "@/lib/import-questions";

/** Ajuju has no AI of its own. This prepares a message for one the player already uses. */
export default function AiHelp({ onClose, onPaste }: { onClose: () => void; onPaste: () => void }) {
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(20);
  const [level, setLevel] = useState<Level>(3);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(questionRequest(topic, count, levelName(level)));
      setCopied(true);
      setError("");
    } catch { setError("Copying isn't available here. Try opening Ajuju in Chrome or Safari."); }
  }

  return (
    <Sheet label="Questions from a topic or textbook" onClose={onClose} form>
      <h2>From a topic or textbook</h2>
      <p>We&apos;ll write a message for you to send to ChatGPT, Claude or any AI app you use.</p>
      <div className="form">
        <label htmlFor="ai-topic">Topic</label>
        <input id="ai-topic" value={topic} maxLength={200} onChange={(event) => { setTopic(event.target.value); setCopied(false); }} placeholder="Strength of materials" autoComplete="off" />
      </div>
      <Choice label="How many questions?" value={count} onChange={(value) => { setCount(value); setCopied(false); }} options={[10, 20, 40].map((value) => ({ value, label: String(value) }))} />
      <LevelPicker value={level} onChange={(value) => { setLevel(value); setCopied(false); }} />
      <ol className="how-to">
        <li>Copy the message.</li>
        <li>Paste it into the AI app. For a textbook, attach the file or a few photos of the chapter.</li>
        <li>Copy its reply, come back here and paste it.</li>
      </ol>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack">
        <button type="button" className={`btn ${copied ? "soft" : ""}`} onClick={copy}><span aria-live="polite">{copied ? "Copied" : "Copy the message"}</span></button>
        <button type="button" className={`btn ${copied ? "" : "soft"}`} onClick={onPaste}>Paste the reply</button>
        <button type="button" className="btn plain" onClick={onClose}>Cancel</button>
      </div>
      <p className="small-print">AI can get things wrong, so read through the questions before you play.</p>
    </Sheet>
  );
}
