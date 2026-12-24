"use client";

import { useEffect, useRef, useState } from "react";
import { CAPITAL_QUESTIONS, FLAG_QUESTIONS } from "@/lib/content/geography";
import { TRIVIA_QUESTIONS, TRIVIA_TOPICS } from "@/lib/content/trivia";
import { ROUND_SIZE, buildRound, type Question, type RoundQuestion } from "@/lib/games/quiz";

type GameKind = "flags" | "capital" | "trivia";

const ALL_TOPICS = "All topics";
const SECONDS_PER_QUESTION = 15;
const TIMED_OUT = -1;

const CONFIG: Record<GameKind, { symbol: string; eyebrow: string; description: string; questions: Question[]; topics: string[] }> = {
  flags: { symbol: "🏁", eyebrow: "GEOGRAPHY SPRINT", description: "Spot the flag, name the country, and beat the clock.", questions: FLAG_QUESTIONS, topics: [] },
  capital: { symbol: "🌍", eyebrow: "WORLD KNOWLEDGE", description: "Match each country to its capital before time runs out.", questions: CAPITAL_QUESTIONS, topics: [] },
  trivia: { symbol: "💡", eyebrow: "QUICK THINKING", description: "Pick a topic and see how much you know.", questions: TRIVIA_QUESTIONS, topics: [ALL_TOPICS, ...TRIVIA_TOPICS] },
};

function KnowledgeGame({ kind }: { kind: GameKind }) {
  const config = CONFIG[kind];
  const [topic, setTopic] = useState(ALL_TOPICS);
  const [round, setRound] = useState<RoundQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [remaining, setRemaining] = useState(SECONDS_PER_QUESTION);
  const [stage, setStage] = useState<"intro" | "playing" | "finished">("intro");
  const seen = useRef(new Set<string>());

  const current = round[index];
  const playing = stage === "playing";
  // Running out of time counts as an answer, so it can't be changed afterwards.
  const answered = selected ?? (playing && remaining === 0 ? TIMED_OUT : null);
  const score = answers.reduce((total, answer, i) => total + (answer === round[i]?.answer ? 1 : 0), 0);
  const liveScore = score + (current && answered === current.answer && playing ? 1 : 0);
  const progress = round.length ? ((index + (answered !== null ? 1 : 0)) / round.length) * 100 : 0;

  useEffect(() => {
    if (!playing || selected !== null) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [playing, selected, index]);

  const begin = () => {
    const pool = topic === ALL_TOPICS ? config.questions : config.questions.filter((item) => item.category === topic);
    setRound(buildRound(pool, seen.current));
    setIndex(0);
    setAnswers([]);
    setSelected(null);
    setRemaining(SECONDS_PER_QUESTION);
    setStage("playing");
  };

  const next = () => {
    if (answered === null) return;
    setAnswers([...answers, answered]);
    if (index + 1 >= round.length) {
      setStage("finished");
      return;
    }
    setIndex(index + 1);
    setSelected(null);
    setRemaining(SECONDS_PER_QUESTION);
  };

  if (stage === "intro") {
    return (
      <section className="knowledge-game">
        <div className="knowledge-intro">
          <span className="knowledge-symbol">{config.symbol}</span>
          <p className="kicker">{config.eyebrow}</p>
          <p>{config.description}</p>
        </div>
        {config.topics.length > 0 && <>
          <p className="knowledge-label">CHOOSE A TOPIC</p>
          <div className="knowledge-categories">
            {config.topics.map((item) => (
              <button key={item} type="button" aria-pressed={topic === item} className={topic === item ? "selected" : ""} onClick={() => setTopic(item)}>{item}</button>
            ))}
          </div>
        </>}
        <div className="knowledge-rules">
          <span>{ROUND_SIZE} questions</span><span>{SECONDS_PER_QUESTION} seconds each</span><span>1 point per correct answer</span>
        </div>
        <button type="button" className="knowledge-primary" onClick={begin}>Start playing <span>→</span></button>
      </section>
    );
  }

  if (stage === "finished") {
    const share = score / round.length;
    return (
      <section className="knowledge-game knowledge-results">
        <span className="knowledge-symbol">{share >= 0.8 ? "🏆" : share >= 0.5 ? "⭐" : "💪"}</span>
        <p className="kicker">ROUND COMPLETE</p>
        <h2>{share >= 0.8 ? "Brilliant work!" : share >= 0.5 ? "Nice effort!" : "Keep practising!"}</h2>
        <p className="knowledge-final-score">{score}<small> / {round.length}</small></p>
        <p>You answered {score} {score === 1 ? "question" : "questions"} correctly.</p>
        <div className="knowledge-result-actions">
          <button type="button" className="knowledge-primary" onClick={begin}>Play again <span>↻</span></button>
          {kind === "trivia" && <button type="button" className="knowledge-secondary" onClick={() => setStage("intro")}>Change topic</button>}
        </div>
      </section>
    );
  }

  return (
    <section className="knowledge-game">
      <div className="knowledge-progress">
        <span>QUESTION {index + 1} / {round.length}</span>
        <span>{liveScore} {liveScore === 1 ? "POINT" : "POINTS"}</span>
      </div>
      <div className="knowledge-progress-track"><span style={{ width: `${progress}%` }} /></div>
      <div className="knowledge-timer"><span>TIME LEFT</span><strong className={remaining <= 5 ? "urgent" : ""}>{remaining}s</strong></div>
      {/* Plain img: the flags are small local SVGs, which next/image doesn't optimise. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {current.image ? <img key={current.id} className="knowledge-flag" src={current.image} alt={kind === "flags" ? "The flag to name" : ""} width={160} height={120} /> : <p className="knowledge-category">{current.category.toUpperCase()}</p>}
      <h2 className="knowledge-question">{current.prompt}</h2>
      <div className="knowledge-options">
        {current.options.map((option, i) => {
          const state = answered === null ? "" : i === current.answer ? "correct" : answered === i ? "incorrect" : "";
          return (
            <button key={option} type="button" disabled={answered !== null} className={state} onClick={() => setSelected(i)}>
              <span>{String.fromCharCode(65 + i)}</span>{option}
              {state === "correct" ? <b>✓</b> : state === "incorrect" ? <b>×</b> : null}
            </button>
          );
        })}
      </div>
      {answered !== null && (
        <div className="knowledge-explanation" role="status">
          <strong>{answered === current.answer ? "Correct!" : answered === TIMED_OUT ? "Time's up!" : "Not quite!"}</strong>
          {answered !== current.answer && <p>The answer is <b>{current.correct}</b>.</p>}
          <p>{current.fact}</p>
        </div>
      )}
      <button type="button" className="knowledge-primary knowledge-next" disabled={answered === null} onClick={next}>
        {index + 1 === round.length ? "See results" : "Next question"} <span>→</span>
      </button>
    </section>
  );
}

export function FlagRush() { return <KnowledgeGame kind="flags" />; }
export function CapitalClash() { return <KnowledgeGame kind="capital" />; }
export function TopicTrivia() { return <KnowledgeGame kind="trivia" />; }
