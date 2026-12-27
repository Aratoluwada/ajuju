import type { Question } from "@/lib/games/quiz";
import { GAME_COUNTRIES, SIMILAR_FLAGS } from "./countries";

const similarTo = (name: string) =>
  SIMILAR_FLAGS.filter((pair) => pair.includes(name)).flat().filter((other) => other !== name);

/** Some country names need "the" in a sentence. */
const NEEDS_THE = new Set(["gb", "nl", "us", "ae", "ph", "cg", "cd", "gm", "do", "cf", "mv", "sc", "km", "sb", "mh", "bs"]);
const inSentence = (country: { code: string; name: string }) => (NEEDS_THE.has(country.code) ? `the ${country.name}` : country.name);

const withCapital = GAME_COUNTRIES.filter((country) => country.capital);

export const FLAG_QUESTIONS: Question[] = GAME_COUNTRIES.map((country) => ({
  id: country.code,
  category: "World flags",
  level: country.level,
  prompt: "Which country does this flag belong to?",
  image: `/flags/${country.code}.svg`,
  correct: country.name,
  // Wrong answers come from the same level, so rare countries don't give themselves away.
  wrong: GAME_COUNTRIES.filter(({ level, name }) => level === country.level && name !== country.name && !similarTo(country.name).includes(name)).map(({ name }) => name),
  fact: country.capital && !country.capitalPrompt
    ? `This is the flag of ${inSentence(country)}. Its capital is ${country.capital}`.replace(/\.?$/, ".")
    : `This is the flag of ${inSentence(country)}.`,
}));

export const CAPITAL_QUESTIONS: Question[] = withCapital.map((country) => ({
  id: country.code,
  category: "World capitals",
  level: country.capitalLevel,
  prompt: country.capitalPrompt ?? `What is the capital of ${inSentence(country)}?`,
  image: `/flags/${country.code}.svg`,
  correct: country.capital!,
  wrong: withCapital.filter(({ capitalLevel, code }) => capitalLevel === country.capitalLevel && code !== country.code).map(({ capital }) => capital!),
  fact: country.capitalFact ?? `${country.capital} is the capital of ${inSentence(country)}.`,
}));
