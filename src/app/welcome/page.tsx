import type { Metadata } from "next";
import Link from "next/link";
import { Sticker } from "@/components/ui/art";
import Logo from "@/components/ui/logo";
import { POLICIES_READY } from "@/lib/site";

export const metadata: Metadata = { title: { absolute: "Ajuju: quick games for you and your people" } };

/** Sticker, size, and its place across and down the top of the screen. */
const STICKERS = [
  ["flag", 112, 3, 14, -6], ["football", 110, 58, 2, 0], ["word", 116, 33, 39, 0],
  ["capital", 100, 2, 68, 4], ["tic", 106, 66, 62, -4],
] as const;

export default function WelcomePage() {
  return (
    <main className="screen lime welcome">
      <div className="welcome-stickers" aria-hidden="true">
        {STICKERS.map(([art, size, left, top, tilt]) => <span key={art} style={{ left: `${left}%`, top: `${top}%` }}><Sticker art={art} size={size} tilt={tilt} /></span>)}
      </div>
      <div className="welcome-text">
        <Logo width={236} />
        <h1>Quick games for you and your people</h1>
        <p>Ajuju means &ldquo;question&rdquo; in Igbo.</p>
      </div>
      <div className="stack">
        <Link href="/signup" className="btn">Make my player</Link>
        {/* A plain link on purpose: next/link preloads this route, which would turn every visitor into a guest. */}
        <a href="/guest-access" className="btn white">Play as a guest</a>
        <p className="form-switch">Been here before? <Link href="/login">Log in</Link></p>
        {POLICIES_READY && <p className="legal-links"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></p>}
      </div>
    </main>
  );
}
