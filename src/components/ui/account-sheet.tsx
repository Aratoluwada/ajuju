"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Sticker } from "./art";

/** Slides up from the bottom of the screen and covers it until it's answered. */
export function Sheet({ label, onClose, form = false, children }: { label: string; onClose: () => void; form?: boolean; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className={`sheet ${form ? "has-form" : ""}`} aria-label={label} onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div>{children}</div>
    </dialog>
  );
}

type AccountProps = { title?: string; note?: string; onClose: () => void };

/** Some things need an account, so guests are asked to make one. */
export default function AccountSheet({ title = "Make a free account to play with friends", note = "That's how they'll know it's you. You keep the stickers you've already won.", onClose }: AccountProps) {
  return (
    <Sheet label="Make an account" onClose={onClose}>
      <Sticker art="drum" size={112} tilt={-6} />
      <h2>{title}</h2>
      <p>{note}</p>
      <div className="stack">
        <Link href="/signup" className="btn">Make my player</Link>
        <Link href="/login" className="btn soft">Log in</Link>
        <button type="button" className="btn plain" onClick={onClose}>Not now</button>
      </div>
    </Sheet>
  );
}
