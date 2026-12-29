"use client";

import { useState } from "react";
import { getGameByRoomKey } from "@/lib/content/games";
import { SITE_URL } from "@/lib/site";
import { formatOf, type Tournament } from "@/lib/tournaments";

/** The card that goes to the group chat, and ways to send it. */
export default function Invite({ tournament }: { tournament: Tournament }) {
  const { code, title, format, custom, game } = tournament;
  const [note, setNote] = useState("");
  const message = `Join ${title} on Ajuju! ${custom ? "It's our own quiz" : getGameByRoomKey(game)?.name}. ${formatOf(format).card}.\nCode: ${code}`;
  const link = `${SITE_URL}/t/${code}`;

  async function share() {
    try {
      if (navigator.share) { await navigator.share({ title, text: message, url: link }); return; }
      await navigator.clipboard.writeText(`${message}\n${link}`);
      setNote("Copied. Paste it in your group.");
      window.setTimeout(() => setNote(""), 3000);
    } catch (cause) {
      // Closing the share sheet isn't a problem worth reporting.
      if (cause instanceof Error && cause.name === "AbortError") return;
      setNote(`Copying isn't available here. The code is ${code}.`);
    }
  }

  return (
    <section className="invite" aria-label="Invite people">
      {/* eslint-disable-next-line @next/next/no-img-element -- the same picture the group will see */}
      <img src={`/t/${code}/card`} alt={`${title}. Join with the code ${code}.`} width={1200} height={630} />
      <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`} target="_blank" rel="noreferrer">Send to WhatsApp</a>
      <div>
        <button type="button" className="text-button" onClick={share}>Share another way</button>
        <a className="text-button" href={`/t/${code}/card`} download={`ajuju-${code}.png`}>Save the picture</a>
      </div>
      {note && <p role="status">{note}</p>}
    </section>
  );
}
