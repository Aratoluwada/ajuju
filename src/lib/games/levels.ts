export type Level = 1 | 2 | 3 | 4 | 5;

export const LEVELS: { level: Level; name: string }[] = [
  { level: 1, name: "Very easy" },
  { level: 2, name: "Easy" },
  { level: 3, name: "Medium" },
  { level: 4, name: "Hard" },
  { level: 5, name: "Very hard" },
];

export const DEFAULT_LEVEL: Level = 2;
export const levelName = (level: number) => LEVELS.find((item) => item.level === level)?.name ?? "Easy";

/** Memory Match by level. Same numbers as private.memory_size in the database. */
export const MEMORY_SIZES: Record<Level, { pairs: number; moveLimit: number }> = {
  1: { pairs: 4, moveLimit: 12 },
  2: { pairs: 6, moveLimit: 18 },
  3: { pairs: 8, moveLimit: 26 },
  4: { pairs: 10, moveLimit: 32 },
  5: { pairs: 12, moveLimit: 38 },
};

const KEY = "ajuju-level";

/** The level this person last chose, on any game. */
export function lastLevel(): Level {
  try {
    const saved = Number(localStorage.getItem(KEY));
    if (saved >= 1 && saved <= 5) return saved as Level;
  } catch { /* private browsing */ }
  return DEFAULT_LEVEL;
}

export function rememberLevel(level: Level) {
  try { localStorage.setItem(KEY, String(level)); } catch { /* optional */ }
}
