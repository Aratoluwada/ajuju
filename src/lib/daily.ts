import { CAPITAL_QUESTIONS, FLAG_QUESTIONS } from "@/lib/content/geography";
import { TRIVIA_QUESTIONS } from "@/lib/content/trivia";
import type { Question } from "@/lib/games/quiz";

/** A small repeatable random number generator, so everyone gets the same question. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Everyone gets the same question, so the hardest two levels are left out.
const POOLS = [FLAG_QUESTIONS, TRIVIA_QUESTIONS, CAPITAL_QUESTIONS].map((pool) => pool.filter((question) => question.level <= 3));

/** The day where the player is, such as "2026-12-26". */
export function today(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function dailyQuestion(day: string): Question & { options: string[] } {
  const dayNumber = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const pool = POOLS[dayNumber % POOLS.length];
  const random = seeded(dayNumber);
  // Steps through the whole pool before anything repeats.
  const turn = Math.floor(dayNumber / POOLS.length);
  const question = pool[(turn * 31) % pool.length];
  const sort = (items: readonly string[]) => items.map((item) => ({ item, key: random() })).sort((a, b) => a.key - b.key).map(({ item }) => item);
  return { ...question, options: sort([question.correct, ...sort(question.wrong).slice(0, 3)]) };
}
