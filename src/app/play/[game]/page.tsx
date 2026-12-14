"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import MemoryMatch from "@/components/memory-match";
import TicTacToe from "@/components/tic-tac-toe";
import RockPaperScissors from "@/components/rock-paper-scissors";
import WordGuess from "@/components/word-guess";
const catalogue: Record<string,{name:string;tag:string;description:string}> = {
 memory:{name:"Memory Match",tag:"MEMORY",description:"Find every matching pair."},
 tic:{name:"Tic-Tac-Toe",tag:"STRATEGY",description:"Three in a row."},
 rps:{name:"Rock Paper Scissors",tag:"QUICK PLAY",description:"Make your move."},
 flags:{name:"Flag Rush",tag:"GEOGRAPHY",description:"Recognise the flag."},
 capital:{name:"Capital Clash",tag:"GEOGRAPHY",description:"Match countries with capitals."},
 trivia:{name:"Topic Trivia",tag:"TRIVIA",description:"Test what you know."},
 word_guess:{name:"Word Guess",tag:"WORD GAME",description:"Find the five-letter word."}
};
export default function GameScreen(){
 const params=useParams<{game:string}>(); const search=useSearchParams();
 const game=catalogue[params.game]; const mode=search.get("mode")==="computer"?"computer":"solo";
 if(!game)return <main className="dedicated-game"><Link href="/" className="dedicated-back">← Back to games</Link><h1>Game not found</h1></main>;
 return <main className="dedicated-game">
  <header className="dedicated-header"><Link href="/" className="dedicated-back">← All games</Link><Link href="/" className="dedicated-wordmark">ajuju<span>✳</span></Link><span className="dedicated-mode">{mode==="computer"?"VS COMPUTER":"SOLO PLAY"}</span></header>
  <section className="dedicated-content"><div className="dedicated-title"><p className="kicker">{game.tag} · PLAY</p><h1>{game.name}</h1><p>{game.description}</p></div>
   <div className="dedicated-board">
    {params.game==="memory"&&<MemoryMatch/>}{params.game==="tic"&&<TicTacToe mode={mode}/>}
    {params.game==="rps"&&<RockPaperScissors/>}{params.game==="word_guess"&&<WordGuess/>}
    {["flags","capital","trivia"].includes(params.game)&&<div className="coming-game"><span>✳</span><h2>This game is getting its own playable experience.</h2><p>The dedicated screen is ready. Its full game mechanics are still being built.</p><Link href="/">Choose another game</Link></div>}
   </div></section></main>;
}
