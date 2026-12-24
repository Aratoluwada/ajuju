"use client";
import { useEffect, useMemo, useRef, useState } from "react";

const LINES=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function judge(board:(string|null)[]) {
  for(const line of LINES){const [a,b,c]=line;if(board[a]&&board[a]===board[b]&&board[a]===board[c])return {winner:board[a],line};}
  return board.every(Boolean)?{winner:"draw",line:[]}:null;
}
function minimax(board:(string|null)[],turn:string,me:string,depth:number):number {
  const result=judge(board);if(result)return result.winner===me?10-depth:result.winner==="draw"?0:depth-10;
  const next=turn==="X"?"O":"X";const scores:number[]=[];
  board.forEach((cell,index)=>{if(cell)return;const copy=[...board];copy[index]=turn;scores.push(minimax(copy,next,me,depth+1));});
  return turn===me?Math.max(...scores):Math.min(...scores);
}
function chooseMove(board:(string|null)[],mark:string,level:string) {
  const open=board.map((v,i)=>v? -1:i).filter(i=>i>=0);
  if(level==="easy")return open[Math.floor(Math.random()*open.length)];
  const other=mark==="X"?"O":"X";let best=-Infinity;let choices:number[]=[];
  open.forEach(i=>{const copy=[...board];copy[i]=mark;const score=minimax(copy,other,mark,1);if(score>best){best=score;choices=[i];}else if(score===best)choices.push(i);});
  return choices[Math.floor(Math.random()*choices.length)];
}
const empty=()=>Array(9).fill(null) as (string|null)[];
type Props={mode:"computer"|"two"};
export default function TicTacToe({mode}:Props) {
  const [level,setLevel]=useState("hard");
  const [mine,setMine]=useState("X");
  const [board,setBoard]=useState(empty);
  const [turn,setTurn]=useState("X");
  const [score,setScore]=useState({X:0,O:0,draw:0});
  const [rounds,setRounds]=useState(0);
  const scored=useRef(false);
  const result=useMemo(()=>judge(board),[board]);
  const played=score.X+score.O+score.draw;
  const matchOver=rounds>0&&played>=rounds;
  const cpuMark=mode==="computer"?(mine==="X"?"O":"X"):null;
  const cpuTurn=!!cpuMark&&!result&&!matchOver&&turn===cpuMark;
  useEffect(()=>{
    if(!result||scored.current)return;
    scored.current=true;
    const winner=result.winner as "X"|"O"|"draw";
    const id=window.setTimeout(()=>setScore(s=>({...s,[winner]:s[winner]+1})),0);
    return ()=>window.clearTimeout(id);
  },[result]);
  useEffect(()=>{
    if(!cpuTurn)return;
    const id=window.setTimeout(()=>{
      const index=chooseMove(board,cpuMark!,level);
      setBoard(old=>{if(old[index]||judge(old))return old;const next=[...old];next[index]=cpuMark!;return next;});
      setTurn(t=>t==="X"?"O":"X");
    },420);
    return ()=>window.clearTimeout(id);
  },[cpuTurn,board,cpuMark,level]);
  const resetRound=()=>{setBoard(empty());setTurn("X");scored.current=false;};
  const resetMatch=(n=rounds)=>{setRounds(n);setScore({X:0,O:0,draw:0});resetRound();};
  const play=(index:number)=>{
    if(board[index]||result||matchOver||cpuTurn)return;
    setBoard(old=>{const next=[...old];next[index]=turn;return next;});
    setTurn(t=>t==="X"?"O":"X");
  };
  const names=mode==="computer"?{X:mine==="X"?"You":"Computer",O:mine==="O"?"You":"Computer"}:{X:"Player X",O:"Player O"};
  const matchWinner=score.X===score.O?"The match is a draw":score.X>score.O?names.X+" wins the match!":names.O+" wins the match!";
  const status=result?(result.winner==="draw"?"It's a draw!":names[result.winner as "X"|"O"]+" wins!") : cpuTurn?"Computer is thinking…":mode==="computer"?"Your turn.":names[turn as "X"|"O"]+"'s turn.";
  return <div className="tic-game">
    <p className="game-instruction">{mode==="computer"?"Challenge the computer. Choose your mark and difficulty.":"Take turns on the same device. X always starts."}</p>
    <div className="tic-settings">
      <div><span>ROUNDS</span><div className="tic-setting-buttons">{[[0,"Endless"],[3,"3"],[5,"5"],[10,"10"]].map(([n,label])=><button key={n} className={rounds===n?"selected":""} onClick={()=>resetMatch(Number(n))}>{label}</button>)}<input className="tic-custom-rounds" aria-label="Custom number of rounds" type="number" min="1" max="99" placeholder="Custom" value={[0,3,5,10].includes(rounds)?"":rounds} onChange={e=>resetMatch(Math.max(0,Math.min(99,Number(e.target.value)||0)))}/></div></div>
      {mode==="computer"&&<><div><span>LEVEL</span><div className="tic-setting-buttons"><button className={level==="easy"?"selected":""} onClick={()=>{setLevel("easy");resetMatch();}}>Easy</button><button className={level==="hard"?"selected":""} onClick={()=>{setLevel("hard");resetMatch();}}>Unbeatable</button></div></div><div><span>YOU ARE</span><div className="tic-setting-buttons"><button className={mine==="X"?"selected":""} onClick={()=>{setMine("X");resetMatch();}}>X</button><button className={mine==="O"?"selected":""} onClick={()=>{setMine("O");resetMatch();}}>O</button></div></div></>}
    </div>
    <div className="tic-score"><span>{names.X}<b>{score.X}</b></span><span>Draws<b>{score.draw}</b></span><span>{names.O}<b>{score.O}</b></span></div>
    {rounds>0&&<p className="word-status">{matchOver?"Match over":`Round ${played+1} of ${rounds}`}</p>}
    <p className="tic-status" role="status">{status}</p>
    <div className="tic-board">{board.map((cell,index)=><button key={index} type="button" aria-label={`Row ${Math.floor(index/3)+1}, column ${index%3+1}: ${cell??"empty"}`} disabled={!!cell||!!result||matchOver||cpuTurn} className={cell==="X"?"mark-x":cell==="O"?"mark-o":""} onClick={()=>play(index)}>{cell}</button>)}</div>
    {matchOver&&<p className="win-message">{matchWinner} <span>Final score {score.X} : {score.O}{score.draw?` (${score.draw} drawn)`:""}</span></p>}
    <button className="restart-button" onClick={()=>matchOver?resetMatch(rounds):resetRound()}>{matchOver?"New match":result?"Next round":"Restart round"}</button>
  </div>;
}
