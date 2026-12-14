"use client";
import { useState } from "react";

const MOVES = [{id:"rock",name:"Rock",icon:"✊",beats:"scissors"},{id:"paper",name:"Paper",icon:"✋",beats:"rock"},{id:"scissors",name:"Scissors",icon:"✌️",beats:"paper"}] as const;
type Move = typeof MOVES[number]["id"];
const randomMove = ():Move => MOVES[Math.floor(Math.random()*3)].id;
const empty = {you:0,computer:0,draw:0};
export default function RockPaperScissors() {
  const [rounds,setRounds] = useState(0);
  const [score,setScore] = useState(empty);
  const [last,setLast] = useState<{you:Move;computer:Move;out:"you"|"computer"|"draw"}|null>(null);
  const played = score.you + score.computer + score.draw;
  const over = rounds > 0 && played >= rounds;
  const reset = (n=rounds) => {setRounds(n);setScore(empty);setLast(null);};
  const pick = (you:Move) => {
    if (over) return;
    const computer = randomMove();
    const out = you===computer ? "draw" : MOVES.find(m=>m.id===you)!.beats===computer ? "you" : "computer";
    setLast({you,computer,out});
    setScore(s=>({...s,[out]:s[out]+1}));
  };
  const winner = score.you===score.computer ? "The match is a draw" : score.you>score.computer ? "You win the match!" : "The computer wins the match";
  return <div className="rps-game">
    <p className="game-instruction">Choose rock, paper or scissors. Rock beats scissors, scissors beats paper, and paper beats rock.</p>
    <div className="rps-rounds"><span>ROUNDS</span>{[[0,"Endless"],[3,"3"],[5,"5"],[10,"10"]].map(([n,label])=><button key={n} className={rounds===n?"selected":""} onClick={()=>reset(Number(n))}>{label}</button>)}<input aria-label="Custom rounds" type="number" min="1" max="99" placeholder="Custom" value={[0,3,5,10].includes(rounds)?"":rounds} onChange={e=>reset(Math.max(0,Math.min(99,Number(e.target.value)||0)))}/></div>
    <div className="rps-score"><span>You <b>{score.you}</b></span><span>Draws <b>{score.draw}</b></span><span>Computer <b>{score.computer}</b></span></div>
    {rounds>0&&<p className="word-status">{over?"Match over":`Round ${played+1} of ${rounds}`}</p>}
    {last&&<div className="rps-result"><span>You<br/><b>{MOVES.find(m=>m.id===last.you)!.icon}</b></span><strong>{last.out==="draw"?"DRAW":last.out==="you"?"YOU WIN":"COMPUTER WINS"}</strong><span>Computer<br/><b>{MOVES.find(m=>m.id===last.computer)!.icon}</b></span></div>}
    <div className="rps-choices">{MOVES.map(move=><button key={move.id} disabled={over} onClick={()=>pick(move.id)}><span>{move.icon}</span>{move.name}</button>)}</div>
    {over&&<p className="win-message">{winner} <span>Final score {score.you} : {score.computer}{score.draw? ` (${score.draw} drawn)`:""}</span></p>}
    <button className="restart-button" onClick={()=>reset()}>{over?"New match":"Reset score"}</button>
  </div>;
}
