import type { Question } from "@/lib/games/quiz";
import { GAME_COUNTRIES, SIMILAR_FLAGS } from "./countries";

const similarTo = (name: string) =>
  SIMILAR_FLAGS.filter((pair) => pair.includes(name)).flat().filter((other) => other !== name);

/** Some country names need "the" in a sentence. */
const NEEDS_THE = new Set(["gb", "nl", "us", "ae", "ph"]);
const inSentence = (country: { code: string; name: string }) => (NEEDS_THE.has(country.code) ? `the ${country.name}` : country.name);

const names = GAME_COUNTRIES.map((country) => country.name);
const withCapital = GAME_COUNTRIES.filter((country) => country.capital);
const capitals = withCapital.map((country) => country.capital!);

export const FLAG_QUESTIONS: Question[] = GAME_COUNTRIES.map((country) => ({
  id: country.code,
  category: "World flags",
  prompt: "Which country does this flag belong to?",
  image: `/flags/${country.code}.svg`,
  correct: country.name,
  wrong: names.filter((name) => name !== country.name && !similarTo(country.name).includes(name)),
  fact: country.capital && !country.capitalPrompt
    ? `This is the flag of ${inSentence(country)}. Its capital is ${country.capital}`.replace(/\.?$/, ".")
    : `This is the flag of ${inSentence(country)}.`,
}));

export const CAPITAL_QUESTIONS: Question[] = withCapital.map((country) => ({
  id: country.code,
  category: "World capitals",
  prompt: country.capitalPrompt ?? `What is the capital of ${inSentence(country)}?`,
  image: `/flags/${country.code}.svg`,
  correct: country.capital!,
  wrong: capitals.filter((capital) => capital !== country.capital),
  fact: country.capitalFact ?? `${country.capital} is the capital of ${inSentence(country)}.`,
}));
