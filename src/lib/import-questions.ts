import { problemWith, type PackQuestion } from "./packs";

/**
 * Turns pasted text or a text file into questions. It understands:
 *
 *   What is the unit of force?        1. What is the unit of force?
 *   * Newton                          A) Joule
 *   - Joule                           B) Newton
 *   - Watt                            Answer: B
 *   > Named after Isaac Newton.       Explanation: Named after Isaac Newton.
 *
 * and tables or CSV files: question, right answer, up to three wrong answers,
 * explanation.
 */
export type Imported = { questions: PackQuestion[]; skipped: { text: string; reason: string }[] };

type Draft = { prompt: string[]; options: { text: string; letter: string; right: boolean }[]; answer: string; fact: string[] };

const NUMBERED = /^(?:question|q)?\s*\d{1,3}\s*[.):]\s+/i;
const LETTERED = /^\(?([a-h])\s*[.):]\s*(\S.*)$/i;
const RIGHT = /^[*✓✔]\s*(\S.*)$/;
const WRONG = /^[-–•✗✘]\s*(\S.*)$/;
const ANSWER = /^(?:the\s+)?(?:correct\s+|right\s+)?(?:answer|ans)\s*(?:is)?\s*[:.\-–=]?\s*(\S.*)$/i;
const EXPLAIN = /^(?:>|(?:explanation|reason|because|why|note|fact)\s*:)\s*(\S.*)$/i;
const MARKED_RIGHT = /\s*(?:\((?:correct|right|answer)\)|[✓✔]|\*)\s*$/i;

const empty = (): Draft => ({ prompt: [], options: [], answer: "", fact: [] });

function finish(draft: Draft, result: Imported) {
  const prompt = draft.prompt.join(" ").trim();
  if (!prompt && draft.options.length === 0) return;
  const skip = (reason: string) => result.skipped.push({ text: prompt || draft.options[0].text, reason });

  let options = draft.options;
  const answer = draft.answer.trim();
  if (answer) {
    // "B", "B) Newton" or the answer written out in full.
    const letter = answer.match(/^\(?([a-h])\)?(?:[.):\s]|$)/i)?.[1]?.toLowerCase();
    const same = (text: string) => text.trim().toLowerCase() === answer.toLowerCase();
    const chosen = options.find((option) => same(option.text)) ?? options.find((option) => letter && option.letter === letter);
    if (chosen) options = options.map((option) => ({ ...option, right: option === chosen }));
    else options = [{ text: answer, letter: "", right: true }, ...options.map((option) => ({ ...option, right: false }))];
  }

  const right = options.filter((option) => option.right);
  if (options.length < 2) return skip("It needs a right answer and at least one wrong one.");
  if (right.length === 0) return skip("We can't tell which answer is right.");
  if (right.length > 1) return skip("It has more than one right answer.");

  const question: PackQuestion = {
    prompt,
    correct: right[0].text.trim(),
    wrong: options.filter((option) => !option.right).slice(0, 3).map((option) => option.text.trim()),
    fact: draft.fact.join(" ").trim(),
  };
  const problem = problemWith(question);
  if (problem) return skip(problem);
  result.questions.push(question);
}

/** Splits a CSV or a table copied from a spreadsheet. Quoted cells may hold commas and new lines. */
function readTable(text: string, separator: string) {
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const letter = text[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (letter === '"' && text[i + 1] === '"') { row[row.length - 1] += '"'; i += 1; }
      else if (letter === '"') quoted = false;
      else row[row.length - 1] += letter;
    } else if (letter === '"' && row[row.length - 1].trim() === "") { quoted = true; row[row.length - 1] = ""; }
    else if (letter === separator) row.push("");
    else if (letter === "\n") rows.push([""]);
    else row[row.length - 1] += letter;
  }
  return rows.map((row) => row.map((cell) => cell.trim())).filter((row) => row.some(Boolean));
}

function findSeparator(text: string) {
  const lines = text.split("\n").filter((line) => line.trim());
  if (lines.some((line) => RIGHT.test(line.trim()) || LETTERED.test(line.trim()) || WRONG.test(line.trim()) || ANSWER.test(line.trim()))) return null;
  // Every row of a table has at least a question and two answers.
  return ["\t", ";", ","].find((separator) => {
    const rows = readTable(text, separator);
    return rows.length > 0 && rows.filter((row) => row.length >= 3).length >= rows.length * 0.8;
  }) ?? null;
}

export function importQuestions(input: string): Imported {
  const result: Imported = { questions: [], skipped: [] };
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!text) return result;

  const separator = findSeparator(text);
  if (separator) {
    const rows = readTable(text, separator);
    if (/^(?:question|prompt)s?$/i.test(rows[0][0])) rows.shift();
    for (const [prompt, correct = "", ...rest] of rows) {
      const question = { prompt: prompt.replace(NUMBERED, ""), correct, wrong: rest.slice(0, 3).filter(Boolean), fact: rest[3] ?? "" };
      const problem = problemWith(question);
      if (problem) result.skipped.push({ text: prompt || correct, reason: problem });
      else result.questions.push(question);
    }
    return result;
  }

  let draft = empty();
  let inFact = false;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\*\*|__|^#{1,6}\s+/g, "").trim();
    if (!line) { inFact = false; continue; }
    if (/^(?:```|---+$|===+$)/.test(line)) continue;

    const explain = line.match(EXPLAIN);
    const answer = draft.options.length > 0 || draft.prompt.length > 0 ? line.match(ANSWER) : null;
    const right = line.match(RIGHT);
    const lettered = line.match(LETTERED);
    const wrong = line.match(WRONG);

    if (explain) { draft.fact.push(explain[1]); inFact = true; }
    else if (right) draft.options.push({ text: right[1], letter: "", right: true });
    else if (lettered && draft.prompt.length > 0) {
      const marked = MARKED_RIGHT.test(lettered[2]);
      draft.options.push({ text: lettered[2].replace(MARKED_RIGHT, ""), letter: lettered[1].toLowerCase(), right: marked });
    } else if (wrong && draft.prompt.length > 0) {
      const marked = MARKED_RIGHT.test(wrong[1]);
      draft.options.push({ text: wrong[1].replace(MARKED_RIGHT, ""), letter: "", right: marked });
    } else if (answer) draft.answer = answer[1];
    else if (inFact) draft.fact.push(line);
    else {
      // Plain text after some answers, or a new number, begins another question.
      if (draft.options.length > 0 || draft.answer || (draft.prompt.length > 0 && NUMBERED.test(line))) { finish(draft, result); draft = empty(); }
      draft.prompt.push(line.replace(NUMBERED, "").replace(/^(?:question|q)\s*:\s*/i, ""));
    }
  }
  finish(draft, result);
  return result;
}

/** A message for ChatGPT, Claude or similar, which writes questions Ajuju can read. */
export const questionRequest = (topic: string, count: number, level: string) => `Write ${count} multiple-choice quiz questions about: ${topic.trim() || "[write your topic here, or attach your textbook or notes]"}

Level: ${level.toLowerCase()}. If I have attached a file, use only what is in it.

Write every question in exactly this format, with a blank line between questions and nothing before or after them:

What is the SI unit of force?
* Newton
- Joule
- Watt
- Pascal
> Force is measured in newtons, named after Isaac Newton.

Rules:
- The line starting with * is the only right answer. The three lines starting with - are wrong but believable.
- The line starting with > explains the answer in one short sentence.
- Keep each question under 250 letters and each answer under 100 letters.
- Don't number the questions, and write formulas as plain text.
- Check that every answer is correct.`;
