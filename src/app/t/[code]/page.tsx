import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import TournamentGate from "@/components/tournament/tournament-gate";
import TournamentScreen from "@/components/tournament/tournament-screen";
import { getPlayerState } from "@/lib/supabase/guard";
import { getGameByRoomKey } from "@/lib/content/games";
import { readCard } from "@/lib/tournament-card";
import { formatOf } from "@/lib/tournaments";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  // A preview is a nice extra, so the page still opens without one.
  const card = await readCard(code.toUpperCase()).catch(() => null);
  if (!card) return { title: "Tournament", robots: { index: false } };
  const title = `${card.title} on Ajuju`;
  const description = `${card.custom ? "Our own quiz" : getGameByRoomKey(card.game)?.name}. ${formatOf(card.format).card}. Tap to join, or use the code ${card.code}.`;
  const images = [{ url: `/t/${card.code}/card`, width: 1200, height: 630, alt: `${card.title}. Join with the code ${card.code}.`, type: "image/png" }];
  return {
    title: card.title, description, robots: { index: false },
    openGraph: { type: "website", siteName: "Ajuju", title, description, url: `/t/${card.code}`, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function TournamentPage({ params }: Props) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(upper)) notFound();
  if (upper !== code) redirect(`/t/${upper}`);

  const player = await getPlayerState();
  if (player === "ready") return <TournamentScreen key={code} code={code} />;
  const card = await readCard(code);
  if (!card) notFound();
  return <TournamentGate card={card} needsProfile={player === "needs-profile"} />;
}
