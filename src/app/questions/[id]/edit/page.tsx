import type { Metadata } from "next";
import PackEditor from "@/components/packs/pack-editor";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Edit your quiz" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePlayerOrGuest();
  return <PackEditor id={(await params).id} />;
}
