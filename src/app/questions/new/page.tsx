import type { Metadata } from "next";
import PackEditor from "@/components/packs/pack-editor";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export const metadata: Metadata = { title: "Make a quiz" };

export default async function Page() {
  await requirePlayerOrGuest();
  return <PackEditor id={null} />;
}
