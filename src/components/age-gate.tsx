"use client";

import { useState } from "react";
import { Sticker } from "@/components/ui/art";
import FormTop from "@/components/ui/form-top";

export type AgeGroup = "13-17" | "18+";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** Kept until the tab closes, so going back doesn't give a second try. */
const TOO_YOUNG = "ajuju-guest-only";

/**
 * Asks for a birthday before making an account, without hinting at the right
 * answer. The date itself is never saved or sent, only the age group.
 */
export default function AgeGate({ onDone }: { onDone: (group: AgeGroup) => void }) {
  const [thisYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [stage, setStage] = useState<"ask" | "parent" | "guest">(() => {
    try { return sessionStorage.getItem(TOO_YOUNG) ? "guest" : "ask"; } catch { return "ask"; }
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const now = new Date();
    // Without the day, a birthday this month counts as not having happened yet.
    const age = now.getFullYear() - Number(year) - (Number(month) >= now.getMonth() ? 1 : 0);
    if (age >= 18) onDone("18+");
    else if (age >= 13) setStage("parent");
    else {
      try { sessionStorage.setItem(TOO_YOUNG, "1"); } catch { /* optional */ }
      setStage("guest");
    }
  }

  if (stage === "guest") {
    return (
      <main className="screen lime message-screen">
        <FormTop href="/welcome" />
        <Sticker art="sun" size={168} tilt={-6} />
        <h1>You can play as a guest</h1>
        <p>All eight games are open to you, and your stickers are saved on this phone. You don&apos;t need an account.</p>
        {/* A plain link, so it isn't loaded before it's tapped. */}
        <div className="stack"><a href="/guest-access" className="btn">Play as a guest</a></div>
      </main>
    );
  }

  if (stage === "parent") {
    return (
      <main className="screen lime message-screen">
        <FormTop href="/welcome" />
        <Sticker art="heart" size={160} tilt={-6} />
        <h1>Ask a parent or guardian</h1>
        <p>You need them to say yes before you make an account. Show them this page: we&apos;ll keep your email, nickname, country and game results. Your nickname can appear on leaderboards.</p>
        <div className="stack">
          <button type="button" className="btn" onClick={() => onDone("13-17")}>They said yes</button>
          <a href="/guest-access" className="btn soft">Play as a guest instead</a>
        </div>
      </main>
    );
  }

  return (
    <main className="screen">
      <FormTop href="/welcome" />
      <h1 className="big-title">When were you born?</h1>
      <p className="section-note">We only use this to set up your account. We don&apos;t save the date.</p>
      <form className="form" onSubmit={submit}>
        <label htmlFor="birth-month">Month</label>
        <select id="birth-month" value={month} onChange={(event) => setMonth(event.target.value)} required>
          <option value="" disabled>Pick a month</option>
          {MONTHS.map((name, i) => <option key={name} value={i}>{name}</option>)}
        </select>
        <label htmlFor="birth-year">Year</label>
        <select id="birth-year" value={year} onChange={(event) => setYear(event.target.value)} required>
          <option value="" disabled>Pick a year</option>
          {Array.from({ length: 100 }, (_, i) => thisYear - i).map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <button type="submit" className="btn">Continue</button>
      </form>
    </main>
  );
}
