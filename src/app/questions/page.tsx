import type { Metadata } from "next";
import PacksScreen from "@/components/packs/packs-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Your questions" };

export default async function QuestionsPage() {
  await requirePlayerOrGuest();
  return <PacksScreen />;
}
