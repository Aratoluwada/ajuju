import type { Metadata } from "next";
import PackScreen from "@/components/packs/pack-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Your quiz" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePlayerOrGuest();
  return <PackScreen id={(await params).id} />;
}
