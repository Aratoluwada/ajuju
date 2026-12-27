"use client";

import { useRef } from "react";

const TRIES = 4;
const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * Sends race answers one after another while the player carries on. The first
 * answer to a question always stands, so sending one again is safe.
 */
export function useAnswerQueue(send: (move: Record<string, unknown>) => Promise<boolean>) {
  const queue = useRef<{ question: number; choice: number }[]>([]);
  const running = useRef(false);

  return async (question: number, choice: number) => {
    queue.current.push({ question, choice });
    if (running.current) return;
    running.current = true;
    while (queue.current.length > 0) {
      for (let attempt = 1; attempt <= TRIES; attempt += 1) {
        if (await send(queue.current[0])) break;
        await pause(300 * attempt);
      }
      queue.current.shift();
    }
    running.current = false;
  };
}
