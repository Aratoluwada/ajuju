import type { Metadata } from "next";
import FriendsScreen from "@/components/friends-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Play with friends" };

export default async function FriendsPage() {
  await requirePlayerOrGuest();
  return <FriendsScreen />;
}
