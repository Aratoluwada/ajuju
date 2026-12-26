import type { Metadata } from "next";
import AvatarScreen from "@/components/avatar-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Pick your player" };

export default async function AvatarPage() {
  await requirePlayerOrGuest();
  return <AvatarScreen />;
}
