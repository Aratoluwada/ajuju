"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/account-sheet";
import { problemWith, type PackQuestion } from "@/lib/packs";

type Props = { start: PackQuestion | null; onClose: () => void; onSave: (question: PackQuestion) => void; onDelete?: () => void };

export default function QuestionForm({ start, onClose, onSave, onDelete }: Props) {
  const [prompt, setPrompt] = useState(start?.prompt ?? "");
  const [correct, setCorrect] = useState(start?.correct ?? "");
  const [wrong, setWrong] = useState(() => [0, 1, 2].map((i) => start?.wrong[i] ?? ""));
  const [fact, setFact] = useState(start?.fact ?? "");
  const [error, setError] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const question = { prompt: prompt.trim(), correct: correct.trim(), wrong: wrong.map((answer) => answer.trim()).filter(Boolean), fact: fact.trim() };
    const problem = problemWith(question);
    if (problem) setError(problem);
    else onSave(question);
  }

  return (
    <Sheet label={start ? "Change the question" : "Write a question"} onClose={onClose} form>
      <h2>{start ? "Change the question" : "Write a question"}</h2>
      <form className="form" onSubmit={submit}>
        <label htmlFor="q-prompt">Question</label>
        <textarea id="q-prompt" rows={2} maxLength={300} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="What is the SI unit of force?" />
        <label htmlFor="q-right">Right answer</label>
        <input id="q-right" className="is-right" maxLength={120} value={correct} onChange={(event) => setCorrect(event.target.value)} placeholder="Newton" autoComplete="off" />
        <label htmlFor="q-wrong-0">Wrong answers</label>
        {wrong.map((answer, i) => (
          <input key={i} id={`q-wrong-${i}`} aria-label={`Wrong answer ${i + 1}`} maxLength={120} value={answer} onChange={(event) => setWrong(wrong.map((old, j) => (j === i ? event.target.value : old)))} placeholder={["Joule", "Watt (optional)", "Pascal (optional)"][i]} autoComplete="off" />
        ))}
        <label htmlFor="q-fact">Why? (optional)</label>
        <input id="q-fact" maxLength={300} value={fact} onChange={(event) => setFact(event.target.value)} placeholder="Shown after everyone answers" autoComplete="off" />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn">{start ? "Done" : "Add question"}</button>
        {onDelete && <button type="button" className="btn soft" onClick={onDelete}>Delete question</button>}
        <button type="button" className="btn plain" onClick={onClose}>Cancel</button>
      </form>
    </Sheet>
  );
}
