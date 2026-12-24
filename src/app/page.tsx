import HomeDashboard from "./home-dashboard";
import { requirePlayerOrGuest } from "@/lib/supabase/guard";

export default async function HomePage() {
  await requirePlayerOrGuest();
  return <HomeDashboard />;
}
