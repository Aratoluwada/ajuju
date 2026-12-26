/* eslint-disable @next/next/no-img-element -- small local SVGs, which next/image doesn't optimise */

export const AVATARS = ["two puffs", "short hair", "a big afro", "a blue headwrap", "glasses", "a green scarf", "beaded braids", "a pink cap", "three hair knots"];

type StickerProps = { art: string; size: number; tilt?: number; className?: string; label?: string };

export function Sticker({ art, size, tilt = 0, className = "", label = "" }: StickerProps) {
  return <img className={`sticker ${className}`} src={`/art/stickers/${art}.svg`} alt={label} width={size} height={size} style={{ width: size, height: size, rotate: `${tilt}deg` }} />;
}

/** The outline of a sticker the player hasn't won yet. */
export function StickerShadow({ art, size, tilt = 0 }: { art: string; size: number; tilt?: number }) {
  return <img className="sticker-shadow" src={`/art/stickers/${art}.svg`} alt="" width={size} height={size} style={{ width: size, height: size, rotate: `${tilt}deg` }} />;
}

export function Avatar({ id, size, className = "", label = "" }: { id: number; size: number; className?: string; label?: string }) {
  return <img className={`avatar ${className}`} src={`/art/avatars/${AVATARS[id] ? id : 0}.svg`} alt={label} width={size} height={size} style={{ width: size, height: size }} />;
}
