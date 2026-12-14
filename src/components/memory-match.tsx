"use client";

import { useEffect, useRef, useState } from "react";

type Tech = { id: string; name: string; mark: string; tone: string };
type Card = { id: number; tech: Tech };
type Best = { moves: number; seconds: number };

const TEAMS: { id: string; name: string; description: string; cards: Tech[] }[] = [
  {
    id: "frontend",
    name: "Frontend Squad",
    description: "The tools behind the interfaces.",
    cards: [
      { id: "html", name: "HTML", mark: "5", tone: "html" },
      { id: "css", name: "CSS", mark: "#", tone: "css" },
      { id: "js", name: "JavaScript", mark: "JS", tone: "js" },
      { id: "react", name: "React", mark: "⚛", tone: "react" },
      { id: "bootstrap", name: "Bootstrap", mark: "B", tone: "bootstrap" },
      { id: "vite", name: "Vite", mark: "ϟ", tone: "vite" },
      { id: "git", name: "Git", mark: "◆", tone: "git" },
      { id: "github", name: "GitHub", mark: "◉", tone: "github" },
    ],
  },
  {
    id: "engineering",
    name: "Hardware Squad",
    description: "Embedded systems, electronics and engineering.",
    cards: [
      { id: "cpp", name: "C++", mark: "C++", tone: "cpp" },
      { id: "arduino", name: "Arduino", mark: "⌁", tone: "arduino" },
      { id: "esp32", name: "ESP32", mark: "32", tone: "esp32" },
      { id: "mqtt", name: "HiveMQ · MQTT", mark: "MQ", tone: "mqtt" },
      { id: "autocad", name: "AutoCAD", mark: "A", tone: "autocad" },
      { id: "onshape", name: "Onshape", mark: "O", tone: "onshape" },
      { id: "fritzing", name: "Fritzing", mark: "F", tone: "fritzing" },
      { id: "cirkit", name: "Cirkit Designer", mark: "C", tone: "cirkit" },
    ],
  },
  {
    id: "fullstack",
    name: "Full Developer Team",
    description: "A mix of frontend, tools and engineering.",
    cards: [
      { id: "html", name: "HTML", mark: "5", tone: "html" },
      { id: "css", name: "CSS", mark: "#", tone: "css" },
      { id: "js", name: "JavaScript", mark: "JS", tone: "js" },
      { id: "react", name: "React", mark: "⚛", tone: "react" },
      { id: "bootstrap", name: "Bootstrap", mark: "B", tone: "bootstrap" },
      { id: "vite", name: "Vite", mark: "ϟ", tone: "vite" },
      { id: "git", name: "Git", mark: "◆", tone: "git" },
      { id: "github", name: "GitHub", mark: "◉", tone: "github" },
      { id: "firebase", name: "Firebase", mark: "ϟ", tone: "firebase" },
      { id: "cpp", name: "C++", mark: "C++", tone: "cpp" },
      { id: "arduino", name: "Arduino", mark: "⌁", tone: "arduino" },
      { id: "esp32", name: "ESP32", mark: "32", tone: "esp32" },
      { id: "mqtt", name: "HiveMQ · MQTT", mark: "MQ", tone: "mqtt" },
      { id: "autocad", name: "AutoCAD", mark: "A", tone: "autocad" },
      { id: "onshape", name: "Onshape", mark: "O", tone: "onshape" },
      { id: "fritzing", name: "Fritzing", mark: "F", tone: "fritzing" },
      { id: "cirkit", name: "Cirkit Designer", mark: "C", tone: "cirkit" },
    ],
  },
];

const LEVELS = [
  { pairs: 4, label: "Easy", moveLimit: 12 },
  { pairs: 6, label: "Medium", moveLimit: 18 },
  { pairs: 8, label: "Hard", moveLimit: 26 },
];

const shuffle = <T,>(items: T[]) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const makeCards = (teamId: string, pairs: number): Card[] => {
  const team = TEAMS.find((item) => item.id === teamId) ?? TEAMS[0];
  return shuffle(shuffle(team.cards).slice(0, pairs).flatMap((tech, index) => [
    { id: index * 2, tech },
    { id: index * 2 + 1, tech },
  ]));
};

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function MemoryMatch() {
  const [teamId, setTeamId] = useState("frontend");
  const [pairs, setPairs] = useState(6);
  const [cards, setCards] = useState<Card[]>(() => makeCards("frontend", 6));
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, setBest] = useState<Record<string, Best>>({});
  const mismatchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const team = TEAMS.find((item) => item.id === teamId) ?? TEAMS[0];
  const level = LEVELS.find((item) => item.pairs === pairs) ?? LEVELS[1];
  const complete = matched.length === pairs;
  const failed = moves >= level.moveLimit && !complete;
  const finished = complete || failed;
  const bestKey = `${teamId}-${pairs}`;
  const bestHere = best[bestKey];
  const remaining = Math.max(0, level.moveLimit - moves);

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        setBest(JSON.parse(localStorage.getItem("ajuju-memory-best-v2") || "{}"));
      } catch {
        setBest({});
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!started || finished) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [started, finished]);

  useEffect(() => {
    if (!complete) return;
    const id = window.setTimeout(() => {
      let saved: Record<string, Best> = {};
      try {
        saved = JSON.parse(localStorage.getItem("ajuju-memory-best-v2") || "{}");
      } catch {
        saved = {};
      }
      const old = saved[bestKey];
      if (!old || moves < old.moves || (moves === old.moves && seconds < old.seconds)) {
        const next = { ...saved, [bestKey]: { moves, seconds } };
        setBest(next);
        try {
          localStorage.setItem("ajuju-memory-best-v2", JSON.stringify(next));
        } catch {
          // Best scores remain available for the current session.
        }
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [complete, bestKey, moves, seconds]);

  useEffect(() => () => {
    if (mismatchTimeout.current) window.clearTimeout(mismatchTimeout.current);
  }, []);

  const reset = (nextTeam = teamId, nextPairs = pairs) => {
    if (mismatchTimeout.current) window.clearTimeout(mismatchTimeout.current);
    setTeamId(nextTeam);
    setPairs(nextPairs);
    setCards(makeCards(nextTeam, nextPairs));
    setOpened([]);
    setMatched([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
  };

  const flip = (cardId: number) => {
    if (finished || opened.length === 2 || opened.includes(cardId)) return;
    const card = cards.find((item) => item.id === cardId);
    if (!card || matched.includes(card.tech.id)) return;

    setStarted(true);
    const next = [...opened, cardId];
    setOpened(next);

    if (next.length === 2) {
      setMoves((value) => value + 1);
      const [first, second] = next.map((id) => cards.find((item) => item.id === id)!);
      if (first.tech.id === second.tech.id) {
        setMatched((value) => [...value, first.tech.id]);
        setOpened([]);
      } else {
        mismatchTimeout.current = window.setTimeout(() => {
          setOpened([]);
          mismatchTimeout.current = null;
        }, 750);
      }
    }
  };

  return (
    <div className="memory-game">
      <p className="game-instruction">Pick a developer team, then match the technology cards before you run out of moves. Your timer tracks how quickly you finish.</p>

      <div className="memory-team-picker" aria-label="Choose a card team">
        {TEAMS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={teamId === option.id ? "selected" : ""}
            onClick={() => reset(option.id, pairs)}
            aria-pressed={teamId === option.id}
          >
            <strong>{option.name}</strong>
            <small>{option.description}</small>
          </button>
        ))}
      </div>

      <div className="memory-levels">
        {LEVELS.map((option) => (
          <button
            key={option.pairs}
            type="button"
            className={pairs === option.pairs ? "selected" : ""}
            onClick={() => reset(teamId, option.pairs)}
            aria-pressed={pairs === option.pairs}
          >
            {option.label}
            <small>{option.pairs} pairs</small>
          </button>
        ))}
      </div>

      <div className="memory-meta">
        <span>MOVES <b>{moves}/{level.moveLimit}</b></span>
        <span>TIME <b>{formatTime(seconds)}</b></span>
        <span>PAIRS <b>{matched.length}/{pairs}</b></span>
      </div>
      <p className="memory-moves-left">{remaining} moves left · {team.name}</p>

      <div className={`memory-board memory-board-${pairs}`}>
        {cards.map((card) => {
          const shown = opened.includes(card.id) || matched.includes(card.tech.id);
          const isMatched = matched.includes(card.tech.id);
          return (
            <button
              key={card.id}
              type="button"
              aria-label={shown ? card.tech.name : "Hidden technology card"}
              aria-pressed={shown}
              disabled={finished || isMatched || opened.includes(card.id) || opened.length === 2}
              className={`memory-card memory-tech-card ${shown ? "revealed" : ""} ${isMatched ? "matched" : ""}`}
              onClick={() => flip(card.id)}
            >
              {shown ? (
                <>
                  <span className={`memory-tech-mark ${card.tech.tone}`}>{card.tech.mark}</span>
                  <span className="memory-tech-name">{card.tech.name}</span>
                </>
              ) : <span className="memory-card-back">✳</span>}
            </button>
          );
        })}
      </div>

      {complete && (
        <div className="memory-outcome win-message" role="status">
          <strong>Developer team complete!</strong>
          <span>You matched all {pairs} pairs in {moves} moves and {formatTime(seconds)}.</span>
          {bestHere && <small>Personal best: {bestHere.moves} moves · {formatTime(bestHere.seconds)}</small>}
          <button type="button" onClick={() => reset()}>Play again</button>
        </div>
      )}
      {failed && (
        <div className="memory-outcome memory-loss" role="status">
          <strong>Out of moves!</strong>
          <span>You found {matched.length} of {pairs} pairs. Give the team another try.</span>
          <button type="button" onClick={() => reset()}>Try again</button>
        </div>
      )}

      {!finished && <button type="button" className="restart-button" onClick={() => reset()}>Shuffle cards</button>}
    </div>
  );
}
