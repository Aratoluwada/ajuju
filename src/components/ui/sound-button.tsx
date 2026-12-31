"use client";

import { setSound, useSoundSettings } from "@/lib/sound";
import Icon from "./icon";

/** Turns all sound off, or back on, from any screen. */
export default function SoundButton() {
  const { music, effects } = useSoundSettings();
  const on = music || effects;
  return (
    <button type="button" className="round-button sound-button" aria-label="Sound" aria-pressed={on} onClick={() => setSound({ music: !on, effects: !on })}>
      <Icon name={on ? "sound" : "muted"} />
    </button>
  );
}

/** Separate switches for music and sound effects. */
export function SoundSwitches() {
  const { music, effects } = useSoundSettings();
  return <>
    <button type="button" role="switch" aria-checked={music} onClick={() => setSound({ music: !music })}>Music<i className="toggle-knob" /></button>
    <button type="button" role="switch" aria-checked={effects} onClick={() => setSound({ effects: !effects })}>Sound effects<i className="toggle-knob" /></button>
  </>;
}
