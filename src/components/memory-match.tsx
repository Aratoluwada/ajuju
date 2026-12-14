"use client";

import { useEffect, useState } from "react";

const SYMBOLS = ["🍉","🌶️","🥁","🦁","🌍","⚽","🪘","🛖","🦋","🍍","🎧","🚀"];
const LEVELS = [{pairs:6,label:"Easy"},{pairs:8,label:"Medium"},{pairs:12,label:"Hard"}];
const shuffle = <T,>(items:T[]) => [...items].sort(() => Math.random() - 0.5);
type Card = { id:number; symbol:string };

export default function MemoryMatch() {
  const [pairs,setPairs] = useState(8);
  const [cards,setCards] = useState<Card[]>(() => shuffle(SYMBOLS.slice(0,8).flatMap((symbol,id) => [{id:id*2,symbol},{id:id*2+1,symbol}])));
  const [opened,setOpened] = useState<number[]>([]);
  const [matched,setMatched] = useState<number[]>([]);
  const [moves,setMoves] = useState(0);
  const [seconds,setSeconds] = useState(0);
  const [started,setStarted] = useState(false);
  const [best,setBest] = useState<Record<number,{moves:number;seconds:number}>>({});
  const complete = matched.length === pairs * 2;
  const fmt = (n:number) => `${Math.floor(n/60)}:${String(n%60).padStart(2,"0")}`;

  useEffect(() => {
    const id = window.setTimeout(() => {
      try { setBest(JSON.parse(localStorage.getItem("ajuju-memory-best") || "{}")); } catch {}
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!started || complete) return;
    const timer = window.setInterval(() => setSeconds(s => s + 1),1000);
    return () => window.clearInterval(timer);
  },[started,complete]);
  useEffect(() => {
    if (!complete) return;
    const id = window.setTimeout(() => {
      let saved:Record<number,{moves:number;seconds:number}> = {};
      try { saved = JSON.parse(localStorage.getItem("ajuju-memory-best") || "{}"); } catch {}
      const old = saved[pairs];
      if (!old || moves < old.moves || (moves === old.moves && seconds < old.seconds)) {
        const next = {...saved,[pairs]:{moves,seconds}};
        setBest(next);
        try { localStorage.setItem("ajuju-memory-best",JSON.stringify(next)); } catch {}
      }
    }, 0);
    return () => window.clearTimeout(id);
  },[complete]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = (count = pairs) => {
    setPairs(count);
    const chosen = shuffle(SYMBOLS).slice(0,count);
    setCards(shuffle(chosen.flatMap((symbol,id) => [{id:id*2,symbol},{id:id*2+1,symbol}])));
    setOpened([]); setMatched([]); setMoves(0); setSeconds(0); setStarted(false);
  };

  const flip = (id:number) => {
    if (opened.length === 2 || opened.includes(id) || matched.includes(id) || complete) return;
    setStarted(true);
    const next = [...opened,id];
    setOpened(next);
    if (next.length === 2) {
      setMoves(m => m + 1);
      const [a,b] = next.map(i => cards.find(c => c.id === i)!);
      if (a.symbol === b.symbol) {
        setMatched(old => [...old,...next]);
        setOpened([]);
      } else {
        window.setTimeout(() => setOpened([]),850);
      }
    }
  };

  const bestHere = best[pairs];
  return <div className="memory-game">
    <p className="game-instruction">Find every matching pair. Choose a difficulty, then beat your personal best for moves and time.</p>
    <div className="memory-levels">{LEVELS.map(level => <button key={level.pairs} className={pairs===level.pairs?"selected":""} onClick={()=>reset(level.pairs)}>{level.label}<small>{level.pairs} pairs</small></button>)}</div>
    <div className="memory-meta"><span>MOVES <b>{moves}</b></span><span>TIME <b>{fmt(seconds)}</b></span><span>PAIRS <b>{matched.length/2}/{pairs}</b></span></div>
    <div className={`memory-board memory-board-${pairs}`}>{cards.map(card => {
      const shown = opened.includes(card.id) || matched.includes(card.id);
      return <button key={card.id} aria-label={shown?card.symbol:"Hidden card"} className={`memory-card ${shown?"revealed":""} ${matched.includes(card.id)?"matched":""}`} onClick={()=>flip(card.id)}>{shown?card.symbol:"✳"}</button>;
    })}</div>
    {complete && <p className="win-message">All {pairs} pairs found in {moves} moves and {fmt(seconds)}! {bestHere && <span>Personal best: {bestHere.moves} moves · {fmt(bestHere.seconds)}</span>} <button onClick={()=>reset()}>Play again</button></p>}
    <button className="restart-button" onClick={()=>reset()}>Shuffle cards</button>
  </div>;
}
