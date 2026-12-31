"use client";

import Link from "next/link";
import { useSoundWhen } from "@/lib/sound";
import Icon from "./icon";
import SoundButton from "./sound-button";

type Props = {
  /** Where the close button goes. */
  href?: string;
  /** Used instead of a link when closing needs a question first. */
  onClose?: () => void;
  label?: string;
  /** Shows one bar for each question or round. */
  steps?: { total: number; current: number };
  children?: React.ReactNode;
};

/** The top of a game: close, progress and, usually, the time left. */
export default function GameTop({ href, onClose, label = "Close the game", steps, children }: Props) {
  return (
    <header className="game-top">
      {href
        ? <Link href={href} className="round-button" aria-label={label}><Icon name="close" /></Link>
        : <button type="button" className="round-button" aria-label={label} onClick={onClose}><Icon name="close" /></button>}
      {steps
        ? <div className="steps" role="img" aria-label={`${steps.current + 1} of ${steps.total}`} style={{ gridTemplateColumns: `repeat(${steps.total}, minmax(0, 1fr))` }}>
          {Array.from({ length: steps.total }, (_, i) => <span key={i} className={i < steps.current ? "done" : i === steps.current ? "now" : ""} />)}
        </div>
        : <div className="grow" />}
      {children}
      <SoundButton />
    </header>
  );
}

export function TimeLeft({ seconds, urgentAt = 5 }: { seconds: number; urgentAt?: number }) {
  useSoundWhen(seconds > 0 && seconds <= Math.min(5, urgentAt) && "tick", seconds, { rate: seconds <= 2 ? 1.2 : 1 });
  const label = seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : String(seconds);
  return <div className={`time-left ${seconds <= urgentAt ? "urgent" : ""}`} role="timer" aria-label={`${seconds} seconds left`}>{label}</div>;
}
