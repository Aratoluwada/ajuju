import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminScreen from "@/components/admin-screen";
import { isSupabaseConfigured } from "@/lib/supabase/guard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Looks like any other missing page to everyone who isn't an admin. */
export default async function AdminPage() {
  if (!isSupabaseConfigured()) notFound();
  const { data } = await (await createClient()).rpc("is_admin");
  if (data !== true) notFound();
  return <AdminScreen />;
}
