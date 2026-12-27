import type { Metadata } from "next";
import PackPractice from "@/components/packs/pack-practice";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Practise" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePlayerOrGuest();
  return <PackPractice id={(await params).id} />;
}
