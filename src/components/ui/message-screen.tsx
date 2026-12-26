import { Sticker } from "./art";

export default function MessageScreen({ art, title, children }: { art: string; title: string; children: React.ReactNode }) {
  return (
    <main className="screen lime message-screen">
      <Sticker art={art} size={176} tilt={-6} />
      <h1>{title}</h1>
      {children}
    </main>
  );
}
