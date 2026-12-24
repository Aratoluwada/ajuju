import Link from "next/link";

export default function LobbyShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="lobby-page">
      <header className="lobby-header">
        <Link className="lobby-back" href="/">← All games</Link>
        <Link className="lobby-brand" href="/">ajuju<span>✳</span></Link>
        <span className="lobby-phase">FRIENDS MODE</span>
      </header>
      <section className="lobby-main">{children}</section>
    </main>
  );
}
