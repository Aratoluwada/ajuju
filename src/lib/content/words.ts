import type { Level } from "@/lib/games/levels";

/** Words that can be the answer in Word Guess, solo and online. */
export const WORD_GUESS_ANSWERS = "about above actor adapt admit adopt adult again agent agree ahead alarm album alert alike allow alone along alter among angle angry apart apple apply arena argue arise array aside asset audio avoid award aware baker basic basis beach began begin being below bench black blame blank blind block board boost booth bound brain brand bread break breed brief bring broad brown build built buyer cable carry catch cause chain chair chart chase cheap check chest chief child china choir civil claim class clean clear click climb clock close cloud coach coast count court cover craft crash cream cross crowd crown curve cycle daily dance delay depth dirty doubt dozen draft drama dream dress drive early earth eight elite empty enjoy enter entry equal error event every exact exist extra faith false fault fiber field fifth fifty final first fixed flash fleet floor focus force forty forum found frame frank fresh front fruit fully funny giant given glass globe going grace grade grand grant grass great green gross group grown guard guess guest guide happy heart heavy horse hotel house human ideal image index inner issue joint judge known label large laser laugh layer learn least leave legal level light limit links lived local logic loose lower lucky lunch magic major maker march match maybe mayor media metal might minor minus mixed model money month moral motor mount mouse mouth movie music needs never night noise north noted novel nurse occur ocean offer often order other ought paint panel paper party peace phase phone photo piece pilot pitch place plain plane plant plate point pound power press price pride prime print prior prize proof proud prove queen quick quiet quite radio raise range rapid reach ready refer right rival river robot rough round route royal rural scale scene scope score sense serve seven shall shape share sharp sheet shelf shell shift shirt shock short shown sight since sixth sixty skill sleep slide small smart smile solid solve sorry sound south space spare speak speed spend spent split sport staff stage stake stand start state steam steel stick still stock stone stood store storm story strip stuck study stuff style sugar suite super sweet table taken taste teach thank their theme there these thick thing think third those three threw throw tight times tired title today topic total touch tough tower track trade train treat trend trial tribe trick tried truck truly trust truth twice union unity until upper upset urban usage usual valid value video virus visit vital voice waste watch water wheel where which while white whole woman women world worry worse worth would write wrong wrote yield young youth".split(" ");

/**
 * How tricky each answer is, from 1 to 5. Words with rare or repeated letters
 * are harder, and so are words with many lookalikes, such as light and night.
 */
export const WORD_LEVELS: Map<string, Level> = (() => {
  const seen: Record<string, number> = {};
  for (const word of WORD_GUESS_ANSWERS) for (const letter of new Set(word)) seen[letter] = (seen[letter] ?? 0) + 1;
  const scored = WORD_GUESS_ANSWERS.map((word) => {
    const letters = [...new Set(word)];
    const rarity = letters.reduce((sum, letter) => sum + Math.log(WORD_GUESS_ANSWERS.length / seen[letter]), 0) / letters.length;
    const lookalikes = WORD_GUESS_ANSWERS.filter((other) => [...other].filter((letter, i) => letter === word[i]).length === 4).length;
    return { word, score: rarity + (5 - letters.length) * 0.6 + lookalikes * 0.15 };
  }).sort((a, b) => a.score - b.score || a.word.localeCompare(b.word));
  return new Map(scored.map(({ word }, i) => [word, (Math.floor((i * 5) / scored.length) + 1) as Level]));
})();

export type LetterMark = "correct" | "present" | "absent";

/** Online matches use the same rules, in private.word_marks in the database. */
export function markGuess(guess: string, answer: string): LetterMark[] {
  const result = Array<LetterMark>(5).fill("absent");
  const remaining: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) result[i] = "correct";
    else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === "correct") continue;
    if (remaining[guess[i]] > 0) {
      result[i] = "present";
      remaining[guess[i]]--;
    }
  }
  return result;
}
