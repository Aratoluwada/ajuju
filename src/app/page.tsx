import HomeScreen from "@/components/home-screen";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export default async function HomePage() {
  await requirePlayerOrGuest();
  return <HomeScreen />;
}
