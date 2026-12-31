"use client";

import { useGameMusic } from "@/lib/sound";

/** For game screens that share a component with their menus. */
export default function GameMusic() {
  useGameMusic();
  return null;
}
