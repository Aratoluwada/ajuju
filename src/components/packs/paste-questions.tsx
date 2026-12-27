"use client";

import { useMemo, useState } from "react";
import { Sheet } from "@/components/ui/account-sheet";
import { importQuestions } from "@/lib/import-questions";
import type { PackQuestion } from "@/lib/packs";

const MAX_FILE = 1024 * 1024;
const EXAMPLE = `What is the SI unit of force?
* Newton
- Joule
- Watt
> Named after Isaac Newton.`;

export default function PasteQuestions({ onClose, onAdd }: { onClose: () => void; onAdd: (questions: PackQuestion[]) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const { questions, skipped } = useMemo(() => importQuestions(text), [text]);

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    if (!/\.(txt|csv|tsv|md)$/i.test(file.name)) {
      setError("We can only read text and CSV files. For a PDF or Word file, open it, copy the questions and paste them here.");
      return;
    }
    if (file.size > MAX_FILE) { setError("That file is too big. Use one under 1 MB."); return; }
    try { setText(await file.text()); } catch { setError("We couldn't open that file. Try pasting the questions instead."); }
  }

  return (
    <Sheet label="Add many questions" onClose={onClose} form>
      <h2>Add many questions</h2>
      <p>Put a star before the right answer and a dash before the wrong ones. Exam papers with A, B, C, D and &ldquo;Answer: B&rdquo; work too.</p>
      <textarea className="paste-box" rows={9} value={text} onChange={(event) => { setText(event.target.value); setError(""); }} placeholder={EXAMPLE} aria-label="Your questions" spellCheck={false} />
      <label className="btn soft file-button">Upload a text or CSV file<input type="file" accept=".txt,.csv,.tsv,.md,text/plain,text/csv" onChange={upload} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      {text.trim() && (
        <div className="import-result" role="status">
          <p><strong>{questions.length} ready to add</strong>{skipped.length > 0 && `, ${skipped.length} can't be used`}</p>
          {skipped.length > 0 && <ul>{skipped.slice(0, 5).map((item, i) => <li key={i}><strong>{item.text.slice(0, 70)}</strong>{item.reason}</li>)}</ul>}
          {skipped.length > 5 && <p>And {skipped.length - 5} more.</p>}
        </div>
      )}
      <div className="stack">
        <button type="button" className="btn" disabled={questions.length === 0} onClick={() => onAdd(questions)}>{questions.length > 0 ? `Add ${questions.length} ${questions.length === 1 ? "question" : "questions"}` : "Add questions"}</button>
        <button type="button" className="btn plain" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
