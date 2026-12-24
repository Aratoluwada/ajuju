import { redirect } from "next/navigation";

// Rooms aren't live yet, so the prototype lobby (src/components/game-lobby.tsx)
// stays hidden until Stage 3 connects it to real rooms.
export default function LobbyPage() {
  redirect("/");
}
