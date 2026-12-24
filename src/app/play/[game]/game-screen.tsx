"use client";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import MemoryMatch from "@/components/memory-match";
import TicTacToe from "@/components/tic-tac-toe";
import RockPaperScissors from "@/components/rock-paper-scissors";
import WordGuess from "@/components/word-guess";
import FootballTrivia from "@/components/football-trivia";
import { FlagRush, CapitalClash, TopicTrivia } from "@/components/knowledge-games";

const names: Record<string,string> = { memory:"Memory Match",tic:"Tic-Tac-Toe",rps:"Rock Paper Scissors",flags:"Flag Rush",capital:"Capital Clash",trivia:"Topic Trivia",word_guess:"Word Guess",football_trivia:"Football Trivia" };
export default function GameScreen(){
 const params=useParams<{game:string}>(); const search=useSearchParams(); const router=useRouter();
 const mode=search.get("mode")==="computer"?"computer":"solo";
 const name=names[params.game];
 if(!name)return <main className="dedicated-game"><Link href="/" className="dedicated-back">← Back</Link><h1>Game not found</h1></main>;
 if(params.game==="memory")return <main className="memory-only-screen"><button type="button" className="dedicated-close" aria-label="Close game" onClick={()=>router.push("/")}>×</button><MemoryMatch/></main>;
 return <main className="dedicated-game">
  <header className="dedicated-header"><Link href="/" className="dedicated-back">← All games</Link><Link href="/" className="dedicated-wordmark">ajuju<span>✳</span></Link><span className="dedicated-mode">{mode==="computer"?"VS COMPUTER":"SOLO PLAY"}</span><button type="button" className="dedicated-close" aria-label="Close game" onClick={()=>router.push("/")}>×</button></header>
  <section className="dedicated-content"><div className="dedicated-title"><h1>{name}</h1></div><div className="dedicated-board">
   {params.game==="tic"&&<TicTacToe mode={mode}/>}
   {params.game==="rps"&&<RockPaperScissors/>}
   {params.game==="word_guess"&&<WordGuess/>}
   {params.game==="football_trivia"&&<FootballTrivia/>}
   {params.game==="flags"&&<FlagRush/>}
   {params.game==="capital"&&<CapitalClash/>}
   {params.game==="trivia"&&<TopicTrivia/>}
  </div></section></main>;
}
