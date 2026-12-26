import type { Metadata } from "next";
import MeScreen from "@/components/me-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Me" };

export default async function ProfilePage() {
  await requirePlayerOrGuest();
  return <MeScreen />;
}
