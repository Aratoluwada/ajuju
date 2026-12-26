"use client";

import MessageScreen from "@/components/ui/message-screen";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <MessageScreen art="tic" title="Something went wrong">
      <p>It&apos;s not your fault. Try again, and if it keeps happening, come back in a few minutes.</p>
      <div className="stack">
        <button type="button" className="btn" onClick={reset}>Try again</button>
        {/* A full page load gives the app a clean start after an error. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="btn plain">Back to games</a>
      </div>
    </MessageScreen>
  );
}
