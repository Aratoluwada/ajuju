"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AccountSheet from "@/components/ui/account-sheet";
import { Sticker } from "@/components/ui/art";
import Choice from "@/components/ui/choice";
import GameTop from "@/components/ui/game-top";
import LevelPicker from "@/components/ui/level-picker";
import { GAMES, PACK_GAME, defaultRace, getGameByRoomKey } from "@/lib/content/games";
import { ROOM_OPTIONS } from "@/lib/content/room-options";
import { lastLevel, type Level } from "@/lib/games/levels";
import { listPacks, type Pack } from "@/lib/packs";
import { usePlayer } from "@/lib/player";
import { DURATIONS, FORMATS, createTournament, suitsFormat, type Format } from "@/lib/tournaments";

const QUIZ = PACK_GAME.roomKey;
const WITHOUT_LEVELS = ["tic_tac_toe", "rock_paper_scissors", QUIZ];
const QUESTIONS = ["flag_rush", "capital_clash", "topic_trivia", "football_trivia", QUIZ];
const DEFAULTS: Record<string, string> = { rock_paper_scissors: "5", custom_quiz: "30" };
const TIME_LABEL: Record<Format, string> = { live: "How long can people join?", anytime: "How long is it open?", knockout: "How long should it take?" };
const TIME_NOTE: Record<Format, string> = {
  live: "Press start any time before then, once everyone is here.",
  anytime: "The winner is whoever leads when time runs out.",
  knockout: "The clock begins when you draw the pairs. The time is shared between the rounds.",
};

export default function NewTournamentScreen({ game: firstGame, quiz: firstQuiz }: { game: string; quiz: string | null }) {
  const router = useRouter();
  const { status } = usePlayer();
  const [title, setTitle] = useState("");
  const [game, setGame] = useState(firstQuiz ? QUIZ : firstGame);
  const [quiz, setQuiz] = useState(firstQuiz ?? "");
  const [format, setFormat] = useState<Format>(suitsFormat(firstQuiz ? QUIZ : firstGame, "live") ? "live" : "knockout");
  const [hours, setHours] = useState(24);
  const [options, setOptions] = useState<Record<string, string>>({});
  const [level, setLevel] = useState<Level>(lastLevel);
  /** Null until the host picks one. */
  const [pickedRace, setRace] = useState<number | null>(null);
  const [packs, setPacks] = useState<Pack[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsAccount, setNeedsAccount] = useState(false);

  useEffect(() => {
    if (status !== "member") return;
    listPacks().then(setPacks, () => setPacks([]));
  }, [status]);

  const option = ROOM_OPTIONS[game];
  const chosen = options[game] ?? DEFAULTS[game] ?? option?.choices[0].value ?? null;
  const picked = getGameByRoomKey(game);
  const pack = packs?.find((item) => item.id === quiz) ?? packs?.[0];
  const isQuestions = QUESTIONS.includes(game);
  const race = pickedRace ?? defaultRace(game);

  function pickGame(next: string) {
    setGame(next);
    setError("");
    if (!suitsFormat(next, format)) setFormat("knockout");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (status !== "member") { setNeedsAccount(true); return; }
    setBusy(true);
    setError("");
    try {
      const made = await createTournament({
        title, game, format, hours, level: WITHOUT_LEVELS.includes(game) ? null : level,
        // With one clock for everything, there's no time for each question.
        option: game === QUIZ && race ? null : chosen, race: isQuestions ? race : 0, quiz: game === QUIZ ? pack?.id ?? null : null,
      });
      router.replace(`/t/${made.code}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="screen lime">
      <GameTop href="/friends" label="Back" />
      <h1 className="big-title">Make a tournament</h1>
      <form className="tournament-form" onSubmit={submit}>
        <div className="form">
          <label htmlFor="tournament-title">Name</label>
          <input id="tournament-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(""); }} maxLength={40} placeholder="Friday night cup" autoComplete="off" required />
        </div>

        <fieldset className="pick-game">
          <legend>Game</legend>
          <div>
            {[...GAMES, PACK_GAME].map((item) => (
              <button key={item.id} type="button" aria-pressed={item.roomKey === game} onClick={() => pickGame(item.roomKey)}>
                <Sticker art={item.sticker} size={44} />{item.name}
              </button>
            ))}
          </div>
        </fieldset>

        {game === QUIZ && (packs && packs.length === 0
          ? <p className="notice">You haven&apos;t made a quiz yet. <Link href="/questions" className="text-link">Make one first</Link>, then come back.</p>
          : <label className="room-option"><span>Quiz</span>
            <select value={pack?.id ?? ""} disabled={!packs} onChange={(event) => setQuiz(event.target.value)}>
              {packs ? packs.map((item) => <option key={item.id} value={item.id}>{item.title}</option>) : <option value="">Loading</option>}
            </select>
          </label>)}
        {game === QUIZ && <p className="form-note">You wrote the questions, so you&apos;ll run this one and watch the scores.</p>}

        <fieldset className="pick-format">
          <legend>How it works</legend>
          {FORMATS.map((item) => {
            const suits = suitsFormat(game, item.format);
            return (
              <button key={item.format} type="button" aria-pressed={item.format === format} disabled={!suits} onClick={() => setFormat(item.format)}>
                <span><strong>{item.name}</strong><small>{suits ? item.note : `${picked?.name} can't be played this way.`}</small></span>
                <Sticker art={item.sticker} size={48} />
              </button>
            );
          })}
        </fieldset>

        {option && !(game === QUIZ && race) && (
          <label className="room-option"><span>{option.label}</span>
            <select value={chosen ?? ""} onChange={(event) => setOptions({ ...options, [game]: event.target.value })}>
              {option.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
            </select>
          </label>
        )}
        {isQuestions && <Choice label="Race against time" value={race} onChange={setRace} options={[{ value: 30, label: "30 seconds" }, { value: 60, label: "60 seconds" }, { value: 0, label: "Off" }]} />}
        {!WITHOUT_LEVELS.includes(game) && <LevelPicker value={level} onChange={setLevel} />}
        <div>
          <Choice label={TIME_LABEL[format]} value={hours} onChange={setHours} options={DURATIONS} />
          <p className="form-note">{TIME_NOTE[format]}</p>
        </div>

        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy || status === "loading" || (game === QUIZ && status === "member" && !pack)}>{busy ? "Making it" : "Make the tournament"}</button>
      </form>
      {needsAccount && <AccountSheet title="Make a free account to run a tournament" onClose={() => setNeedsAccount(false)} />}
    </main>
  );
}
