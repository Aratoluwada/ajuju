"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AccountSheet from "@/components/ui/account-sheet";
import { Sticker } from "@/components/ui/art";
import TabScreen from "@/components/ui/tab-screen";
import { listPacks, type Pack } from "@/lib/packs";
import { usePlayer } from "@/lib/player";

const TONES = ["blue", "yellow", "green", "pink"];

export default function PacksScreen() {
  const { status } = usePlayer();
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [error, setError] = useState("");
  const [needsAccount, setNeedsAccount] = useState(false);

  useEffect(() => {
    if (status !== "member") return;
    let active = true;
    listPacks().then(
      (list) => { if (active) setPacks(list); },
      (cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Something went wrong."); },
    );
    return () => { active = false; };
  }, [status]);

  const loading = status === "loading" || (status === "member" && !packs && !error);
  const empty = status === "guest" || packs?.length === 0;

  return (
    <TabScreen>
      <h1 className="page-title">Your questions</h1>
      <p className="section-note">Make a quiz about anything, then play it with friends.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {loading && <div className="stack" role="status" aria-label="Loading your questions">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 92 }} />)}</div>}
      {empty && (
        <div className="empty pink">
          <Sticker art="pack" size={140} tilt={-6} />
          <h2>Make your first quiz</h2>
          <p>Type the questions, paste them, or upload a text file. Great for a class, a birthday or a family night.</p>
        </div>
      )}
      {packs && packs.length > 0 && (
        <ul className="pack-list">
          {packs.map((pack, i) => (
            <li key={pack.id}>
              <Link href={`/questions/${pack.id}`} className={`pack-card ${TONES[i % TONES.length]}`}>
                <span><strong>{pack.title}</strong><small>{pack.questions.length} questions</small></span>
                <Sticker art="pack" size={60} tilt={i % 2 ? -6 : 6} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {status === "guest"
        ? <button type="button" className="btn" onClick={() => setNeedsAccount(true)}>Make a quiz</button>
        : <Link href="/questions/new" className="btn">Make a quiz</Link>}
      {needsAccount && <AccountSheet title="Make a free account to save your questions" onClose={() => setNeedsAccount(false)} />}
    </TabScreen>
  );
}
