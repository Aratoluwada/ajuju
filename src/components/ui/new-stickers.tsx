"use client";

import { useEffect } from "react";
import Link from "next/link";
import { getSticker } from "@/lib/content/stickers";
import { play } from "@/lib/sound";
import { Sticker } from "./art";

/** Shows any stickers a game has just won. */
export default function NewStickers({ ids }: { ids: string[] }) {
  const count = ids.length;
  useEffect(() => {
    if (count === 0) return;
    // After the sound for the end of the game.
    const timer = window.setTimeout(() => play("sticker"), 1100);
    return () => window.clearTimeout(timer);
  }, [count]);
  return ids.map((id) => {
    const sticker = getSticker(id);
    if (!sticker) return null;
    return (
      <Link key={id} href="/stickers" className="new-sticker">
        <span><strong>New sticker: {sticker.name}</strong><small>See it in your collection</small></span>
        <Sticker art={sticker.art} size={60} tilt={8} />
      </Link>
    );
  });
}
