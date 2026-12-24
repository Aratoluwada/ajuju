"use client";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import MemoryMatch from "@/components/memory-match";
import TicTacToe from "@/components/tic-tac-toe";
import RockPaperScissors from "@/components/rock-paper-scissors";
import WordGuess from "@/components/word-guess";
import FootballTrivia from "@/components/football-trivia";
import { FlagRush, CapitalClash, TopicTrivia } from "@/components/knowledge-games";
import { getGame } from "@/lib/content/games";

export default function GameScreen(){
 const params=useParams<{game:string}>(); const search=useSearchParams(); const router=useRouter();
 const game=getGame(params.game);
 if(!game)return <main className="dedicated-game"><Link href="/" className="dedicated-back">← Back</Link><h1>Game not found</h1></main>;
 const mode=game.modes.find(option=>option.mode===search.get("mode")&&option.mode!=="friends")?.mode??game.modes[0].mode;
 if(params.game==="memory")return <main className="memory-only-screen"><button type="button" className="dedicated-close" aria-label="Close game" onClick={()=>router.push("/")}>×</button><MemoryMatch/></main>;
 return <main className="dedicated-game">
  <header className="dedicated-header"><Link href="/" className="dedicated-back">← All games</Link><Link href="/" className="dedicated-wordmark">ajuju<span>✳</span></Link><span className="dedicated-mode">{{computer:"VS COMPUTER",two:"TWO PLAYERS",friends:"FRIENDS MODE",solo:"SOLO PLAY"}[mode]}</span><button type="button" className="dedicated-close" aria-label="Close game" onClick={()=>router.push("/")}>×</button></header>
  <section className="dedicated-content"><div className="dedicated-title"><h1>{game.name}</h1></div><div className="dedicated-board">
   {params.game==="tic"&&<TicTacToe mode={mode==="two"?"two":"computer"}/>}
   {params.game==="rps"&&<RockPaperScissors/>}
   {params.game==="word_guess"&&<WordGuess/>}
   {params.game==="football_trivia"&&<FootballTrivia/>}
   {params.game==="flags"&&<FlagRush/>}
   {params.game==="capital"&&<CapitalClash/>}
   {params.game==="trivia"&&<TopicTrivia/>}
  </div></section></main>;
}
