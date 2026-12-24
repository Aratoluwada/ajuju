"use client";

import { useEffect, useMemo, useState } from "react";

type Category = string;
type Question = {
  category: Category;
  prompt: string;
  options: string[];
  answer: number;
  fact: string;
  visual?: string;
  /** Every possible answer for this kind of question, used to draw wrong options. */
  pool?: string[];
};

type GameKind = "flags" | "capital" | "trivia";

const FLAG_QUESTIONS: Question[] = [
  ["🇳🇬","Nigeria"],["🇬🇭","Ghana"],["🇰🇪","Kenya"],["🇿🇦","South Africa"],
  ["🇪🇬","Egypt"],["🇲🇦","Morocco"],["🇯🇵","Japan"],["🇰🇷","South Korea"],
  ["🇧🇷","Brazil"],["🇦🇷","Argentina"],["🇨🇦","Canada"],["🇲🇽","Mexico"],
  ["🇫🇷","France"],["🇩🇪","Germany"],["🇮🇹","Italy"],["🇪🇸","Spain"],
  ["🇬🇧","United Kingdom"],["🇺🇸","United States"],["🇮🇳","India"],["🇦🇺","Australia"],
  ["🇸🇳","Senegal"],["🇨🇮","Côte d’Ivoire"],["🇨🇲","Cameroon"],["🇹🇷","Türkiye"],
].map(([flag,country], _index, all) => ({
  category: "World flags", prompt: "Which country does this flag belong to?", visual: flag,
  options: [country], answer: 0, pool: all.map((item) => item[1]),
  fact: `${flag} is the national flag of ${country}.`,
}));

const CAPITAL_PAIRS: [string,string,string][] = [
  ["Nigeria","Abuja","🇳🇬"],["Ghana","Accra","🇬🇭"],["Kenya","Nairobi","🇰🇪"],["South Africa","Pretoria","🇿🇦"],
  ["Egypt","Cairo","🇪🇬"],["Morocco","Rabat","🇲🇦"],["Japan","Tokyo","🇯🇵"],["South Korea","Seoul","🇰🇷"],
  ["Brazil","Brasília","🇧🇷"],["Argentina","Buenos Aires","🇦🇷"],["Canada","Ottawa","🇨🇦"],["Mexico","Mexico City","🇲🇽"],
  ["France","Paris","🇫🇷"],["Germany","Berlin","🇩🇪"],["Italy","Rome","🇮🇹"],["Spain","Madrid","🇪🇸"],
  ["United Kingdom","London","🇬🇧"],["United States","Washington, D.C.","🇺🇸"],["India","New Delhi","🇮🇳"],["Australia","Canberra","🇦🇺"],
  ["Senegal","Dakar","🇸🇳"],["Côte d’Ivoire","Yamoussoukro","🇨🇮"],["Cameroon","Yaoundé","🇨🇲"],["Türkiye","Ankara","🇹🇷"],
];
const CAPITAL_QUESTIONS: Question[] = CAPITAL_PAIRS.map(([country,capital,flag]) => ({
  category: "World capitals", prompt: `What is the capital of ${country}?`, visual: flag,
  options: [capital], answer: 0, pool: CAPITAL_PAIRS.map((item) => item[1]),
  fact: `${capital} is the capital of ${country}.`,
}));

const TRIVIA_QUESTIONS: Question[] = [
  {category:"Science",prompt:"Which planet is known as the Red Planet?",options:["Venus","Mars","Jupiter","Mercury"],answer:1,fact:"Iron minerals in Martian soil give Mars its reddish appearance."},
  {category:"Science",prompt:"What is the chemical symbol for water?",options:["O₂","CO₂","H₂O","NaCl"],answer:2,fact:"A water molecule contains two hydrogen atoms and one oxygen atom."},
  {category:"Science",prompt:"Which part of a plant absorbs most water from the soil?",options:["Leaves","Flowers","Roots","Stem"],answer:2,fact:"Roots take up water and minerals and anchor the plant."},
  {category:"Science",prompt:"How many bones are typically in an adult human body?",options:["106","206","306","406"],answer:1,fact:"Most adults have 206 bones."},
  {category:"Science",prompt:"What force keeps us on the ground?",options:["Magnetism","Friction","Gravity","Electricity"],answer:2,fact:"Gravity attracts objects with mass toward one another."},
  {category:"Geography",prompt:"Which is the largest ocean on Earth?",options:["Atlantic","Indian","Arctic","Pacific"],answer:3,fact:"The Pacific Ocean is the largest and deepest ocean."},
  {category:"Geography",prompt:"The Sahara Desert is on which continent?",options:["Asia","Africa","Australia","South America"],answer:1,fact:"The Sahara stretches across much of North Africa."},
  {category:"Geography",prompt:"Which river flows through Egypt?",options:["Nile","Amazon","Danube","Yangtze"],answer:0,fact:"The Nile has supported communities in Egypt for thousands of years."},
  {category:"Geography",prompt:"Which continent has the most countries?",options:["Europe","Asia","Africa","South America"],answer:2,fact:"Africa has 54 internationally recognised sovereign countries."},
  {category:"History",prompt:"Who was the first person to walk on the Moon?",options:["Yuri Gagarin","Neil Armstrong","Buzz Aldrin","John Glenn"],answer:1,fact:"Neil Armstrong stepped onto the Moon during Apollo 11 in 1969."},
  {category:"History",prompt:"Which ancient civilisation built the pyramids at Giza?",options:["Romans","Greeks","Ancient Egyptians","Mayans"],answer:2,fact:"The Giza pyramids were built as royal tombs in ancient Egypt."},
  {category:"History",prompt:"In which year did Nigeria gain independence?",options:["1957","1960","1963","1970"],answer:1,fact:"Nigeria became independent from British rule on 1 October 1960."},
  {category:"Technology",prompt:"What does CPU stand for?",options:["Central Processing Unit","Computer Power Utility","Core Program Upload","Central Print Unit"],answer:0,fact:"The CPU executes instructions and performs calculations in a computer."},
  {category:"Technology",prompt:"Which company created the Android operating system?",options:["Apple","Google","Microsoft","IBM"],answer:1,fact:"Google leads the development of Android."},
  {category:"Technology",prompt:"What does HTML help define?",options:["Web page structure","Battery voltage","Wi-Fi speed","Image resolution"],answer:0,fact:"HTML provides the structure and meaning of content on the web."},
  {category:"Nature",prompt:"What is the largest animal known to have lived on Earth?",options:["African elephant","Blue whale","Giraffe","Great white shark"],answer:1,fact:"The blue whale is the largest known animal."},
  {category:"Nature",prompt:"What do bees collect from flowers to make honey?",options:["Nectar","Rainwater","Tree bark","Seeds"],answer:0,fact:"Worker bees collect nectar and transform it into honey."},
  {category:"Nature",prompt:"Which of these is a mammal that lays eggs?",options:["Dolphin","Platypus","Lion","Bat"],answer:1,fact:"The platypus is an egg-laying mammal called a monotreme."},
  {category:"General",prompt:"How many sides does a hexagon have?",options:["Five","Six","Seven","Eight"],answer:1,fact:"A hexagon is a polygon with six sides."},
  {category:"General",prompt:"Which instrument has black and white keys?",options:["Violin","Flute","Piano","Trumpet"],answer:2,fact:"A standard piano keyboard has groups of black and white keys."},
  {category:"General",prompt:"How many minutes are in two hours?",options:["60","90","120","180"],answer:2,fact:"One hour is 60 minutes, so two hours are 120 minutes."},
  {category:"General",prompt:"Which language is primarily spoken in Brazil?",options:["Spanish","Portuguese","French","English"],answer:1,fact:"Portuguese is the official language of Brazil."},
];

const CONFIG: Record<GameKind,{title:string;eyebrow:string;description:string;questions:Question[];categories:string[]}> = {
  flags:{title:"Flag Rush",eyebrow:"GEOGRAPHY SPRINT",description:"Spot the flag, name the country, and beat the clock.",questions:FLAG_QUESTIONS,categories:["World flags"]},
  capital:{title:"Capital Clash",eyebrow:"WORLD KNOWLEDGE",description:"Match each country to its capital before time runs out.",questions:CAPITAL_QUESTIONS,categories:["World capitals"]},
  trivia:{title:"Topic Trivia",eyebrow:"QUICK THINKING",description:"Pick a topic and see how much you know.",questions:TRIVIA_QUESTIONS,categories:["All topics","Science","Geography","History","Technology","Nature","General"]},
};

function shuffle<T,>(items:T[]) {
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy;
}

/** Shuffles the answers, picking fresh wrong answers when the question has a pool. */
function prepareQuestion(question:Question):Question {
  const correct=question.options[question.answer];
  const wrong=(question.pool??question.options).filter(option=>option!==correct);
  const options=shuffle([correct,...shuffle(wrong).slice(0,3)]);
  return {...question,options,answer:options.indexOf(correct)};
}

export default function KnowledgeGame({kind}:{kind:GameKind}) {
  const config=CONFIG[kind];
  const [category,setCategory]=useState("All topics");
  const [round,setRound]=useState<Question[]>([]);
  const [index,setIndex]=useState(0);
  const [selected,setSelected]=useState<number|null>(null);
  const [answers,setAnswers]=useState<number[]>([]);
  const [remaining,setRemaining]=useState(15);
  const [started,setStarted]=useState(false);
  const [finished,setFinished]=useState(false);
  const current=round[index];
  // -1 means time ran out before the player chose an answer.
  const answered=selected??(started&&!finished&&remaining===0?-1:null);
  const score=answers.reduce((total,answer,i)=>total+(answer===round[i]?.answer?1:0),0);
  const progress=round.length?((index+(answered!==null?1:0))/round.length)*100:0;
  const categories=config.categories;
  const filtered=useMemo(()=>category==="All topics"||kind!=="trivia"?config.questions:config.questions.filter(q=>q.category===category),[category,config.questions,kind]);

  useEffect(()=>{
    if(!started||finished||selected!==null)return;
    const timer=window.setInterval(()=>setRemaining(value=>Math.max(0,value-1)),1000);
    return ()=>window.clearInterval(timer);
  },[started,finished,selected,index]);

  const begin=()=>{
    const chosen=shuffle(filtered).slice(0,10).map(prepareQuestion);
    setRound(chosen);setIndex(0);setAnswers([]);setSelected(null);setRemaining(15);setFinished(false);setStarted(true);
  };
  const choose=(choice:number)=>{if(answered!==null)return;setSelected(choice);};
  const next=()=>{
    if(answered===null)return;
    const updated=[...answers,answered];setAnswers(updated);
    if(index+1>=round.length){setFinished(true);return;}
    setIndex(value=>value+1);setSelected(null);setRemaining(15);
  };
  const restart=()=>{setStarted(false);setFinished(false);setRound([]);setIndex(0);setSelected(null);setAnswers([]);setRemaining(15);};

  if(!started)return <section className="knowledge-game">
    <div className="knowledge-intro"><span className="knowledge-symbol">{kind==="flags"?"🏁":kind==="capital"?"🌍":"💡"}</span><p className="kicker">{config.eyebrow}</p><h2>{config.title}</h2><p>{config.description}</p></div>
    {kind==="trivia"&&<><p className="knowledge-label">CHOOSE A TOPIC</p><div className="knowledge-categories">{categories.map(item=><button key={item} className={category===item?"selected":""} onClick={()=>setCategory(item)}>{item}</button>)}</div></>}
    <div className="knowledge-rules"><span>10 questions</span><span>15 seconds each</span><span>1 point per correct answer</span></div>
    <button className="knowledge-primary" onClick={begin}>Start playing <span>→</span></button>
  </section>;

  if(finished)return <section className="knowledge-game knowledge-results">
    <span className="knowledge-symbol">{score>=round.length*.8?"🏆":score>=round.length*.5?"⭐":"💪"}</span><p className="kicker">ROUND COMPLETE</p><h2>{score>=round.length*.8?"Brilliant work!":score>=round.length*.5?"Nice effort!":"Keep practising!"}</h2>
    <p className="knowledge-final-score">{score}<small> / {round.length}</small></p><p>You answered {score} {score===1?"question":"questions"} correctly.</p>
    <div className="knowledge-result-actions"><button className="knowledge-primary" onClick={begin}>Play again <span>↻</span></button><button className="knowledge-secondary" onClick={restart}>Change {kind==="trivia"?"topic":"game"}</button></div>
  </section>;

  if(!current)return null;
  return <section className="knowledge-game">
    <div className="knowledge-progress"><span>QUESTION {index+1} / {round.length}</span><span>{score} POINTS</span></div>
    <div className="knowledge-progress-track"><span style={{width:progress+"%"}}/></div>
    <div className="knowledge-timer"><span>TIME LEFT</span><strong className={remaining<=5?"urgent":""}>{remaining}s</strong></div>
    <p className="knowledge-category">{current.category.toUpperCase()}</p>
    {current.visual&&<div className="knowledge-visual" aria-label="Flag">{current.visual}</div>}
    <h2 className="knowledge-question">{current.prompt}</h2>
    <div className="knowledge-options">{current.options.map((option,i)=>{
      const state=answered===null?"":i===current.answer?"correct":answered===i?"incorrect":"";
      return <button key={option} disabled={answered!==null} className={state} onClick={()=>choose(i)}><span>{String.fromCharCode(65+i)}</span>{option}{state==="correct"?<b>✓</b>:state==="incorrect"?<b>×</b>:null}</button>;
    })}</div>
    {answered!==null&&<div className="knowledge-explanation"><strong>{answered===current.answer?"Correct!":answered===-1?"Time's up!":"Not quite!"}</strong><p>{current.fact}</p></div>}
    <button className="knowledge-primary knowledge-next" disabled={answered===null} onClick={next}>{index+1===round.length?"See results":"Next question"} <span>→</span></button>
  </section>;
}

export function FlagRush(){return <KnowledgeGame kind="flags"/>;}
export function CapitalClash(){return <KnowledgeGame kind="capital"/>;}
export function TopicTrivia(){return <KnowledgeGame kind="trivia"/>;}
