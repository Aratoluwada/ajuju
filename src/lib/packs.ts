import type { Question } from "@/lib/games/quiz";
import { call, RoomError } from "@/lib/rooms";
import { createClient } from "@/lib/supabase/client";

export type PackQuestion = { prompt: string; correct: string; wrong: string[]; fact: string };
export type Pack = { id: string; title: string; questions: PackQuestion[]; updated_at: string };

export const MIN_QUESTIONS = 3;
export const MAX_QUESTIONS = 200;

/** Same rules as public.save_pack. Returns what's wrong, or an empty string. */
export function problemWith({ prompt, correct, wrong, fact }: PackQuestion) {
  const answers = [correct, ...wrong].map((answer) => answer.trim());
  if (!prompt.trim()) return "Write the question.";
  if (prompt.trim().length > 300) return "The question is too long. Keep it under 300 letters.";
  if (!answers[0]) return "Write the right answer.";
  if (wrong.filter((answer) => answer.trim()).length === 0) return "Add at least one wrong answer.";
  if (wrong.length > 3) return "Use up to 3 wrong answers.";
  if (answers.some((answer) => answer.length > 120)) return "Keep each answer under 120 letters.";
  if (new Set(answers.map((answer) => answer.toLowerCase())).size < answers.length) return "Two of the answers are the same.";
  if (fact.trim().length > 300) return "The explanation is too long. Keep it under 300 letters.";
  return "";
}

const COULD_NOT_LOAD = "We couldn't load your questions. Check your connection and try again.";

export async function listPacks(): Promise<Pack[]> {
  const { data, error } = await createClient().from("question_packs").select("id, title, questions, updated_at").order("updated_at", { ascending: false });
  if (error) throw new RoomError(COULD_NOT_LOAD);
  return data as Pack[];
}

export async function getPack(id: string): Promise<Pack | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await createClient().from("question_packs").select("id, title, questions, updated_at").eq("id", id).maybeSingle();
  if (error) throw new RoomError(COULD_NOT_LOAD);
  return data as Pack | null;
}

export const savePack = (id: string | null, title: string, questions: PackQuestion[]) =>
  call<string>("save_pack", { p_id: id, p_title: title, p_questions: questions });

export async function deletePack(id: string) {
  const { error } = await createClient().from("question_packs").delete().eq("id", id);
  if (error) throw new RoomError("We couldn't delete it. Check your connection and try again.");
}

export const toQuizQuestions = (pack: Pack): Question[] =>
  pack.questions.map((question) => ({ id: question.prompt, category: pack.title, level: 1, ...question }));
