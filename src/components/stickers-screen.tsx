"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/account-sheet";
import { Sticker, StickerShadow } from "@/components/ui/art";
import TabScreen from "@/components/ui/tab-screen";
import { STICKERS } from "@/lib/content/stickers";
import { usePlayer } from "@/lib/player";

const TILTS = [-8, 5, 9, 6, -6, 4, -5, 8, -7, 7, -4, 6];

export default function StickersScreen() {
  const { progress } = usePlayer();
  const [open, setOpen] = useState<string | null>(null);
  const sticker = STICKERS.find((item) => item.id === open);
  const has = (id: string) => progress.stickers.includes(id);

  return (
    <TabScreen>
      <div className="title-row"><h1 className="page-title">My stickers</h1><strong>{progress.stickers.length} of {STICKERS.length}</strong></div>
      <p className="section-note">Tap a shadow to see how to win it.</p>
      <ul className="sticker-book">
        {STICKERS.map((item, i) => (
          <li key={item.id}>
            <button type="button" onClick={() => setOpen(item.id)}>
              {has(item.id) ? <Sticker art={item.art} size={96} tilt={TILTS[i]} /> : <StickerShadow art={item.art} size={96} tilt={TILTS[i]} />}
              <span className={has(item.id) ? "" : "locked"}>{item.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {sticker && (
        <Sheet label={sticker.name} onClose={() => setOpen(null)}>
          {has(sticker.id) ? <Sticker art={sticker.art} size={168} tilt={-5} /> : <StickerShadow art={sticker.art} size={168} tilt={-5} />}
          <h2>{sticker.name}</h2>
          <p>{has(sticker.id) ? "It's yours. The challenge was to" : "To win it,"} {sticker.how}.</p>
          <div className="stack"><button type="button" className="btn" onClick={() => setOpen(null)}>{has(sticker.id) ? "Nice" : "Got it"}</button></div>
        </Sheet>
      )}
    </TabScreen>
  );
}
