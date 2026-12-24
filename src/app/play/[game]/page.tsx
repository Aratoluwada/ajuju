import { requirePlayerOrGuest } from "@/lib/supabase/guard";
import GameScreen from "./game-screen";

export default async function PlayPage() {
  await requirePlayerOrGuest();
  return <GameScreen />;
}
