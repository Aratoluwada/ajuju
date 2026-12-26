"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Sticker } from "./art";

/** Slides up from the bottom of the screen and covers it until it's answered. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="sheet" aria-label={label} onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose(); }}>
      <div>{children}</div>
    </dialog>
  );
}

/** Playing with friends needs an account, so guests are asked to make one. */
export default function AccountSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet label="Make an account" onClose={onClose}>
      <Sticker art="drum" size={112} tilt={-6} />
      <h2>Make a free account to play with friends</h2>
      <p>That&apos;s how they&apos;ll know it&apos;s you. You keep the stickers you&apos;ve already won.</p>
      <div className="stack">
        <Link href="/signup" className="btn">Make my player</Link>
        <Link href="/login" className="btn soft">Log in</Link>
        <button type="button" className="btn plain" onClick={onClose}>Not now</button>
      </div>
    </Sheet>
  );
}
