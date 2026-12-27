"use client";

import { useEffect, useEffectEvent } from "react";

/** Runs once a match has ended, after a moment to see how it ended. */
export default function WhenFinished({ id, delay = 0, onDone }: { id: string; delay?: number; onDone: () => void }) {
  const done = useEffectEvent(onDone);
  useEffect(() => {
    const timer = window.setTimeout(() => done(), delay);
    return () => window.clearTimeout(timer);
  }, [id, delay]);
  return null;
}
