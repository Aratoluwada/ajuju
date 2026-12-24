import { requirePlayerOrGuest } from "@/lib/supabase/guard";
import LobbyScreen from "./lobby-screen";

export default async function LobbyPage() {
  await requirePlayerOrGuest();
  return <LobbyScreen />;
}
