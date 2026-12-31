"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { pauseSound, play, setQuiet, unlock } from "@/lib/sound";

/** These make a sound of their own. */
const OWN_SOUND = ".memory-card, .tic-board button, .word-key, .picks button, .level-picker button, [data-own-sound]";
const QUIET_PAGES = /^\/(privacy|terms|admin)/;

/** Gives every button and link a tap sound, and keeps the music right for the page. */
export default function SoundPlayer() {
  const pathname = usePathname();
  useEffect(() => setQuiet(QUIET_PAGES.test(pathname)), [pathname]);

  useEffect(() => {
    const onTap = () => void unlock();
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("button, a, summary, [role=radio]") : null;
      if (target && !target.closest(OWN_SOUND)) play("tap");
    };
    const onVisible = () => pauseSound(document.hidden);
    const taps = ["pointerup", "touchend", "keydown"] as const;
    taps.forEach((name) => document.addEventListener(name, onTap, { capture: true, passive: true }));
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      taps.forEach((name) => document.removeEventListener(name, onTap, { capture: true }));
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
