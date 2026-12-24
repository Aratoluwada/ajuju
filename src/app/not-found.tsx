import Link from "next/link";

export default function NotFound() {
  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">ajuju<span>✳</span></Link>
      <section className="auth-card">
        <p className="kicker">LOST?</p>
        <h1>We can&apos;t find that page.</h1>
        <p className="auth-subtitle">The link may be old or mistyped.</p>
        <Link href="/" className="auth-submit">Back to the games<span>→</span></Link>
      </section>
    </main>
  );
}
