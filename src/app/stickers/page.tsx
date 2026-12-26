import type { Metadata } from "next";
import StickersScreen from "@/components/stickers-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Your stickers" };

export default async function StickersPage() {
  await requirePlayerOrGuest();
  return <StickersScreen />;
}
