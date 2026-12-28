import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import RoomGate from "@/components/room-gate";
import RoomScreen from "@/components/room-screen";
import { getPlayerState } from "@/lib/supabase/guard";

export const metadata: Metadata = {
  title: "Join my room",
  description: "You've been invited to play on Ajuju.",
  openGraph: { type: "website", siteName: "Ajuju", title: "Join my room on Ajuju", description: "Tap to play with me. It's free." },
  robots: { index: false },
};

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const upper = code.toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(upper)) notFound();
  if (upper !== code) redirect(`/room/${upper}`);

  const player = await getPlayerState();
  return player === "ready"
    ? <RoomScreen key={code} code={code} />
    : <RoomGate code={code} needsProfile={player === "needs-profile"} />;
}
