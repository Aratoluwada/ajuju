"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="auth-page">
      {/* A full page load gives the app a clean start after an error. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="auth-brand">ajuju<span>✳</span></a>
      <section className="auth-card">
        <p className="kicker">OOPS</p>
        <h1>Something went wrong.</h1>
        <p className="auth-subtitle">It&apos;s not your fault. Try again, and if it keeps happening, come back in a few minutes.</p>
        <button type="button" className="auth-submit" onClick={reset}>Try again<span>↻</span></button>
      </section>
    </main>
  );
}
