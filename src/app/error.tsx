"use client";

import { useEffect } from "react";
import MessageScreen from "@/components/ui/message-screen";
import { reportError } from "@/lib/report-error";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Errors with a digest came from the server, which has logged them already.
    if (!error.digest) reportError(error);
  }, [error]);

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
