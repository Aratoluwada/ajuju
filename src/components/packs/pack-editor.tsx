"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AccountSheet from "@/components/ui/account-sheet";
import { Sticker } from "@/components/ui/art";
import FormTop from "@/components/ui/form-top";
import { MAX_QUESTIONS, MIN_QUESTIONS, savePack, type PackQuestion } from "@/lib/packs";
import { usePlayer } from "@/lib/player";
import { usePack } from "@/lib/use-pack";
import AiHelp from "./ai-help";
import PackStatus from "./pack-status";
import PasteQuestions from "./paste-questions";
import QuestionForm from "./question-form";

type Draft = { title: string; questions: PackQuestion[] };

const draftKey = (id: string | null) => `ajuju-quiz-draft-${id ?? "new"}`;

/**
 * Unsaved work is kept on this device. Phones often reload a page after someone
 * has been in another app, such as copying questions out of ChatGPT.
 */
function readDraft(id: string | null): Draft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(id)) ?? "null") as Draft | null;
    return saved && typeof saved.title === "string" && Array.isArray(saved.questions) ? saved : null;
  } catch { return null; }
}

export default function PackEditor({ id }: { id: string | null }) {
  const { status: playerStatus } = usePlayer();
  const { status, pack } = usePack(id);
  if (playerStatus === "loading" || (id && status === "loading")) return <PackStatus status="loading" />;
  if (id && status !== "ready") return <PackStatus status={status === "failed" ? "failed" : "missing"} />;
  return <Editor id={id} start={pack ?? { title: "", questions: [] }} />;
}

function Editor({ id, start }: { id: string | null; start: Draft }) {
  const router = useRouter();
  const { status } = usePlayer();
  const [{ title, questions }, setDraft] = useState<Draft>(() => readDraft(id) ?? { title: start.title, questions: start.questions });
  /** The open sheet. A number is the question being changed. */
  const [open, setOpen] = useState<"new" | "paste" | "ai" | "account" | number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");

  function change(next: Partial<Draft>) {
    const draft = { title, questions, ...next };
    setDraft(draft);
    setError("");
    try { localStorage.setItem(draftKey(id), JSON.stringify(draft)); } catch { /* optional */ }
  }

  function add(more: PackQuestion[]) {
    const known = new Set(questions.map((question) => question.prompt.trim().toLowerCase()));
    const fresh = more.filter((question) => !known.has(question.prompt.trim().toLowerCase())).slice(0, MAX_QUESTIONS - questions.length);
    change({ questions: [...questions, ...fresh] });
    const missed = more.length - fresh.length;
    setAdded(`Added ${fresh.length} ${fresh.length === 1 ? "question" : "questions"}${missed ? `. ${missed} left out because you already have ${missed === 1 ? "it" : "them"}, or the quiz is full` : ""}.`);
    setOpen(null);
  }

  async function save() {
    if (!title.trim()) { setError("Give your quiz a name first."); return; }
    if (questions.length < MIN_QUESTIONS) { setError(`Add at least ${MIN_QUESTIONS} questions.`); return; }
    if (status !== "member") { setOpen("account"); return; }
    setBusy(true);
    setError("");
    try {
      const saved = await savePack(id, title, questions);
      try { localStorage.removeItem(draftKey(id)); } catch { /* optional */ }
      router.replace(`/questions/${saved}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="screen editor">
      <FormTop href={id ? `/questions/${id}` : "/questions"} />
      <h1 className="big-title">{id ? "Change your quiz" : "Make a quiz"}</h1>
      <div className="form">
        <label htmlFor="quiz-title">Name</label>
        <input id="quiz-title" value={title} maxLength={60} onChange={(event) => change({ title: event.target.value })} placeholder="Engineering trivia" autoComplete="off" />
      </div>

      <h2 className="section-title">Add questions</h2>
      <div className="add-ways">
        <button type="button" className="yellow" onClick={() => setOpen("new")}><strong>Write one</strong><small>Type a question</small></button>
        <button type="button" className="blue" onClick={() => setOpen("paste")}><strong>Add many</strong><small>Paste or upload</small></button>
        <button type="button" className="green wide" onClick={() => setOpen("ai")}>
          <span><strong>From a topic or textbook</strong><small>Get ChatGPT or Claude to write them</small></span>
          <Sticker art="brain" size={54} tilt={6} />
        </button>
      </div>
      {added && <p className="notice" role="status">{added}</p>}

      <h2 className="section-title">{questions.length} {questions.length === 1 ? "question" : "questions"}</h2>
      {questions.length === 0
        ? <p className="section-note">Nothing here yet. You need at least {MIN_QUESTIONS}.</p>
        : <ol className="question-list">
          {questions.map((question, i) => (
            <li key={`${i}-${question.prompt}`}>
              <button type="button" onClick={() => setOpen(i)}><strong>{question.prompt}</strong><small>{question.correct}</small></button>
            </li>
          ))}
        </ol>}

      <div className="save-bar">
        {error && <p className="error" role="alert">{error}</p>}
        <button type="button" className="btn" disabled={busy} onClick={save}>{busy ? "Saving" : "Save quiz"}</button>
      </div>

      {(open === "new" || typeof open === "number") && (
        <QuestionForm
          key={open}
          start={typeof open === "number" ? questions[open] : null}
          onClose={() => setOpen(null)}
          onSave={(question) => {
            if (typeof open === "number") { change({ questions: questions.map((old, i) => (i === open ? question : old)) }); setOpen(null); }
            else add([question]);
          }}
          onDelete={typeof open === "number" ? () => { change({ questions: questions.filter((_, i) => i !== open) }); setOpen(null); } : undefined}
        />
      )}
      {open === "paste" && <PasteQuestions onClose={() => setOpen(null)} onAdd={add} />}
      {open === "ai" && <AiHelp onClose={() => setOpen(null)} onPaste={() => setOpen("paste")} />}
      {open === "account" && <AccountSheet title="Make a free account to save your quiz" note="Your questions will still be here when you come back." onClose={() => setOpen(null)} />}
    </main>
  );
}
