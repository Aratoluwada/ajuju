"use client";

import { useEffect, useState } from "react";
import { Sticker } from "@/components/ui/art";
import NewStickers from "@/components/ui/new-stickers";
import { answerDaily, usePlayer } from "@/lib/player";
import { play } from "@/lib/sound";

type Daily = { day: string; prompt: string; image?: string; fact: string; correct: string; options: string[] };

/** One question a day, the same for everyone. */
export default function DailyCard() {
  const { progress } = usePlayer();
  const [daily, setDaily] = useState<Daily | null>(null);
  const [earned, setEarned] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      // The question banks are large, so they load after the page has appeared.
      const { dailyQuestion, today } = await import("@/lib/daily");
      const day = today();
      if (active) setDaily((old) => (old?.day === day ? old : { day, ...dailyQuestion(day) }));
    };
    const onVisible = () => { if (!document.hidden) void load().catch(() => undefined); };
    void load().catch(() => undefined);
    // Swaps in the new question if the app was left open overnight.
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; document.removeEventListener("visibilitychange", onVisible); };
  }, []);

  if (!daily) {
    return (
      <section className="daily" aria-busy="true" aria-label="Loading the question of the day">
        <div className="skeleton" style={{ height: 26, width: "55%" }} />
        <div className="skeleton" style={{ height: 34 }} />
        <div className="daily-answers">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 56 }} />)}</div>
      </section>
    );
  }

  const saved = progress.daily?.day === daily.day ? progress.daily.pick : null;
  // The question can change if new ones are added on the same day.
  const pick = saved !== null && daily.options.includes(saved) ? saved : null;
  return <>
    <section className="daily">
      <div className="daily-head">
        <div><p>Question of the day</p><h2>{daily.prompt}</h2></div>
        {daily.image
          // eslint-disable-next-line @next/next/no-img-element -- small local SVG
          ? <img className="flag" src={daily.image} alt="The flag to name" width={96} height={72} />
          : <Sticker art="sun" size={84} tilt={8} />}
      </div>
      <div className="daily-answers">
        {daily.options.map((option) => {
          const look = pick === null ? "" : option === daily.correct ? "right" : option === pick ? "wrong" : "faded";
          return <button key={option} type="button" className={look} disabled={pick !== null} data-own-sound="" onClick={() => { play(option === daily.correct ? "right" : "wrong"); setEarned(answerDaily(daily.day, option, option === daily.correct)); }}>{option}</button>;
        })}
      </div>
      {pick !== null && <p className="daily-after" role="status"><strong>{pick === daily.correct ? "Yes!" : "Not this time."}</strong> {daily.fact} Come back tomorrow for a new one.</p>}
    </section>
    <NewStickers ids={earned} />
  </>;
}
