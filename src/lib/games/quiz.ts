import type { Level } from "./levels";

export type Question = {
  id: string;
  category: string;
  level: Level;
  prompt: string;
  correct: string;
  /** Wrong answers. When there are more than three, three are picked each time. */
  wrong: readonly string[];
  fact: string;
  image?: string;
};

export type RoundQuestion = Question & { options: string[]; answer: number };

export const ROUND_SIZE = 10;

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks a round with no repeats, using questions the player hasn't seen first.
 * `seen` is updated, and starts again once everything in the pool has been used.
 */
export function buildRound(pool: readonly Question[], seen: Set<string>, size = ROUND_SIZE): RoundQuestion[] {
  const fresh = shuffle(pool.filter((question) => !seen.has(question.id)));
  let chosen = fresh.slice(0, size);
  if (chosen.length < size) {
    const used = shuffle(pool.filter((question) => seen.has(question.id)));
    pool.forEach((question) => seen.delete(question.id));
    chosen = shuffle([...chosen, ...used.slice(0, size - chosen.length)]);
  }
  chosen.forEach((question) => seen.add(question.id));

  return chosen.map((question) => {
    const options = shuffle([question.correct, ...shuffle(question.wrong).slice(0, 3)]);
    return { ...question, options, answer: options.indexOf(question.correct) };
  });
}
