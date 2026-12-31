"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/** Change the folder when a sound changes, because browsers keep these for a year. */
const SOUND_PATH = "/sound/v1";

/** Where each effect starts and how long it lasts, in seconds. Printed by scripts/build-sounds.py. */
const EFFECTS = {
  tap: [0.3, 0.09],
  note: [0.51, 0.6],
  right: [1.23, 0.675],
  wrong: [2.025, 0.47],
  timeup: [2.615, 0.55],
  tick: [3.285, 0.1],
  count: [3.505, 0.35],
  go: [3.975, 0.5],
  flip: [4.595, 0.15],
  match: [4.865, 0.72],
  miss: [5.705, 0.4],
  cross: [6.225, 0.3],
  nought: [6.645, 0.4],
  key: [7.165, 0.07],
  row: [7.355, 0.52],
  pick: [7.995, 0.3],
  draw: [8.415, 0.74],
  win: [9.275, 1.1],
  lose: [10.495, 0.92],
  done: [11.535, 0.8],
  sticker: [12.455, 0.795],
  join: [13.37, 0.3],
} as const;
export type Effect = keyof typeof EFFECTS;

/** The music loops: how long each one is, and how loud. */
const LOOPS = {
  menu: { seconds: 20.0, volume: 0.2 },
  play: { seconds: 16.55172335600907, volume: 0.24 },
} as const;
type LoopName = keyof typeof LOOPS;

/** Every loop has a second of itself added at both ends. */
const LOOP_LEAD = 1;
const EFFECT_VOLUME = 0.75;
/** The effects file starts with a click at this time. */
const CLICK_AT = 0.1;

type Settings = { music: boolean; effects: boolean };
const KEY = "ajuju-sound-v1";
const ON: Settings = { music: true, effects: true };

let settings = ON;
let restored = false;
const listeners = new Set<() => void>();

let context: AudioContext | null = null;
let effectsOut: GainNode;
let musicOut: GainNode;
let effectsBuffer: AudioBuffer | null = null;
/** How much silence this browser added to the start of the effects. */
let shift = 0;
const files = new Map<string, Promise<AudioBuffer>>();
let playing: { name: LoopName; source: AudioBufferSourceNode; gain: GainNode } | null = null;
/** How many game screens are open. */
let games = 0;
let muted = false;
let lastPlayed: Partial<Record<Effect, number>> = {};

function restore() {
  if (restored) return;
  restored = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    // The music is the biggest download, so people saving data can choose it themselves.
    const savingData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    settings = { music: saved.music ?? !savingData, effects: saved.effects !== false };
  } catch { /* keep them on */ }
}

export function setSound(next: Partial<Settings>) {
  restore();
  settings = { ...settings, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private browsing */ }
  listeners.forEach((listener) => listener());
  void unlock();
  updateMusic();
  // Lets the phone rest once the music has faded out.
  if (!settings.music && !settings.effects) window.setTimeout(() => { if (!settings.music && !settings.effects) void context?.suspend(); }, 500);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const read = () => { restore(); return settings; };
export const useSoundSettings = () => useSyncExternalStore(subscribe, read, () => ON);

function load(name: string) {
  let file = files.get(name);
  if (!file) {
    file = fetch(`${SOUND_PATH}/${name}.mp3`)
      .then((response) => { if (!response.ok) throw new Error("Sound unavailable"); return response.arrayBuffer(); })
      .then((data) => context!.decodeAudioData(data));
    // Lets a later tap try again.
    file.catch(() => files.delete(name));
    files.set(name, file);
  }
  return file;
}

function loadEffects() {
  if (effectsBuffer || !settings.effects) return;
  load("effects").then((buffer) => {
    const samples = buffer.getChannelData(0);
    const click = samples.findIndex((value) => Math.abs(value) > 0.3);
    shift = click > 0 ? click / buffer.sampleRate - CLICK_AT : 0;
    effectsBuffer = buffer;
  }, () => undefined);
}

/** Browsers only allow sound after a tap, so this runs on every tap until it works. */
export async function unlock() {
  restore();
  if (!settings.music && !settings.effects) return;
  try {
    if (!context) {
      // Follows the phone's silent switch and mixes with other apps, where that's supported.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      context = new AudioContext();
      effectsOut = context.createGain();
      effectsOut.gain.value = EFFECT_VOLUME;
      effectsOut.connect(context.destination);
      musicOut = context.createGain();
      musicOut.connect(context.destination);
    }
    loadEffects();
    if (context.state !== "running" && !document.hidden) await context.resume();
    updateMusic();
  } catch { /* This browser can't play sound. The game works without it. */ }
}

/** Stops everything while the app is in the background. */
export function pauseSound(hidden: boolean) {
  if (!context) return;
  void (hidden ? context.suspend() : context.resume()).catch(() => undefined);
}

export function play(name: Effect, { rate = 1, volume = 1 }: { rate?: number; volume?: number } = {}) {
  restore();
  if (!settings.effects || !context || context.state !== "running" || !effectsBuffer) return;
  const now = context.currentTime;
  // The same sound twice at once is only louder.
  if (now - (lastPlayed[name] ?? -1) < 0.04) return;
  lastPlayed = { ...lastPlayed, [name]: now };
  const [start, length] = EFFECTS[name];
  const source = context.createBufferSource();
  source.buffer = effectsBuffer;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(effectsOut);
  source.start(0, start + shift, length + 0.02);
  // The music steps back for the big moments.
  if (name === "win" || name === "lose" || name === "done") {
    musicOut.gain.cancelScheduledValues(now);
    musicOut.gain.setTargetAtTime(0.25, now, 0.05);
    musicOut.gain.setTargetAtTime(1, now + 1.4, 0.5);
  }
}

function stopMusic(fade: number) {
  if (!playing || !context) return;
  const { source, gain } = playing;
  gain.gain.cancelScheduledValues(context.currentTime);
  gain.gain.setTargetAtTime(0, context.currentTime, fade / 3);
  source.stop(context.currentTime + fade);
  playing = null;
}

/** Plays the loop that suits the screen, or none. */
function updateMusic() {
  if (!context) return;
  const wanted: LoopName | null = !settings.music || muted ? null : games > 0 ? "play" : "menu";
  if (playing?.name === wanted) return;
  if (!wanted) { stopMusic(0.3); return; }
  load(wanted).then((buffer) => {
    // The player may have moved on while it was loading.
    const still = settings.music && !muted && (games > 0 ? "play" : "menu") === wanted;
    if (!still || !context || playing?.name === wanted) return;
    stopMusic(0.8);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LOOP_LEAD;
    source.loopEnd = LOOP_LEAD + LOOPS[wanted].seconds;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(LOOPS[wanted].volume, context.currentTime, 0.4);
    source.connect(gain).connect(musicOut);
    source.start(0, LOOP_LEAD);
    playing = { name: wanted, source, gain };
  }, () => undefined);
}

/** Pages to read, such as the terms, are quiet. */
export function setQuiet(quiet: boolean) {
  muted = quiet;
  updateMusic();
}

/** Switches to the livelier music while a game screen is open. */
export function useGameMusic() {
  useEffect(() => {
    games += 1;
    updateMusic();
    return () => {
      games -= 1;
      // Moving from one game screen to the next shouldn't restart the music.
      window.setTimeout(updateMusic, 250);
    };
  }, []);
}

/**
 * Plays a sound when something happens. `moment` names the event, such as a
 * question's number, and each one is played once. Nothing plays while `sound`
 * is empty.
 */
export function useSoundWhen(sound: Effect | false | null | undefined, moment: string | number = "", options?: { rate?: number; volume?: number }) {
  const rate = options?.rate;
  const volume = options?.volume;
  useEffect(() => {
    if (sound) play(sound, { rate, volume });
  }, [sound, moment, rate, volume]);
}

/** Plays a sound when a number goes up, such as the players in a room. */
export function useSoundOnMore(sound: Effect, count: number) {
  const before = useRef(count);
  useEffect(() => {
    if (count > before.current) play(sound);
    before.current = count;
  }, [sound, count]);
}
