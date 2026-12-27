import { FOOTBALL_CATEGORIES } from "./football";
import { MEMORY_THEMES } from "./memory-themes";
import { TRIVIA_TOPICS } from "./trivia";

type RoomOption = { label: string; choices: { value: string; label: string }[] };

const withAll = (label: string, values: readonly string[]) => [{ value: "all", label }, ...values.map((value) => ({ value, label: value }))];

/** What the host can choose, by game. Values must match private.game_options. */
export const ROOM_OPTIONS: Record<string, RoomOption | undefined> = {
  custom_quiz: { label: "Time to answer", choices: ["15", "30", "60"].map((value) => ({ value, label: `${value} seconds` })) },
  football_trivia: { label: "Category", choices: withAll("All categories", FOOTBALL_CATEGORIES) },
  memory_match: { label: "Cards", choices: MEMORY_THEMES.map(({ id, name }) => ({ value: id, label: name })) },
  rock_paper_scissors: { label: "Rounds", choices: ["3", "5", "10"].map((value) => ({ value, label: `${value} rounds` })) },
  topic_trivia: { label: "Topic", choices: withAll("All topics", TRIVIA_TOPICS) },
};
