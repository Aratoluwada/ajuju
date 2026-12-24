"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AccountActions from "@/components/account-actions";
import { GAMES, type CatalogueGame } from "@/lib/content/games";

export default function HomeDashboard(){
const router=useRouter();
const [game,setGame]=useState<CatalogueGame|null>(null);
const close=()=>setGame(null);
useEffect(()=>{
  if(!game)return;
  const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")setGame(null);};
  window.addEventListener("keydown",onKey);
  return ()=>window.removeEventListener("keydown",onKey);
},[game]);
return <main className="play-app"><header className="game-header"><Link className="wordmark" href="/">ajuju<span>✳</span></Link><nav><a className="active" href="#games">Play</a><a href="#about">About</a></nav><div className="header-end"><span className="naija-chip">MADE IN NIGERIA 🇳🇬</span><AccountActions/></div></header>
<section className="welcome"><div className="welcome-copy"><p className="kicker">Ẹ JẸ́ KA ṢERÉ · LET&apos;S PLAY</p><h1>Pick a game.<br/><em>Make a moment.</em></h1><p>Quick games, good people, plenty banter. Play on your own, challenge the computer, or invite a friend.</p><a className="jump-button" href="#games">Find a game ↓</a></div><div className="welcome-doodle"><div className="doodle-card card-one">✦</div><div className="doodle-card card-two">?</div><div className="doodle-token">✕</div><span className="doodle-spark">✳</span><span className="doodle-note">YOUR TURN<br/>TO SHINE</span></div><div className="welcome-stamp">NO PRESSURE.<br/>JUST PLAY.</div></section>
<section className="games-wrap" id="games"><div className="section-top"><div><p className="kicker">THE PLAYGROUND</p><h2>What are we playing?</h2></div><span className="game-count">06 PHASE ONE GAMES · 02 EXTRAS</span></div><div className="game-shelf">{GAMES.map((g,i)=><button key={g.id} className="game-tile" type="button" onClick={()=>setGame(g)}><div className={`tile-art ${g.tone}`}><span className="tile-index">0{i+1}</span><span className="tile-icon">{g.icon}</span><span className="tile-category">{g.tag}</span></div><div className="tile-caption"><span><strong>{g.name}</strong><small>{g.desc}</small></span><b>↗</b></div></button>)}</div></section>
<section className="play-nudge" id="about"><span className="nudge-icon">✳</span><div><strong>Solo mood or squad mood?</strong><p>Play at your own pace or take on the computer. Tic-Tac-Toe is ready to play online with a friend.</p></div><span className="yoruba-mark">ÀJÚJÚ</span></section><footer className="game-footer"><span>Made with ❤️ in Nigeria</span><span>Ẹ ṣeré dáadáa — play well.</span><span>© Ajuju 2026</span></footer>
{game&&<div className="overlay" onClick={close}><section className="mode-sheet" role="dialog" aria-modal="true" aria-label={game.name} onClick={e=>e.stopPropagation()}>
<button type="button" className="sheet-close" aria-label="Close" onClick={close}>×</button><div className={`sheet-art ${game.tone}`}>{game.icon}</div><p className="kicker">{game.tag} {game.extra?"· EXTRA GAME":"· PHASE ONE"}</p><h2>{game.name}</h2><p className="sheet-description">{game.desc}</p>
{game.modes.length>1&&<p className="mode-question">How do you want to play?</p>}
<div className="mode-options">{game.modes.map(({mode,icon,title,note},i)=><button key={mode} type="button" autoFocus={i===0} onClick={()=>router.push(mode==="friends"?`/lobby/${game.id}`:`/play/${game.id}?mode=${mode}`)}><span>{icon}</span><span><strong>{title}</strong><small>{note}</small></span><b>→</b></button>)}</div>
</section></div>}</main>;
}
