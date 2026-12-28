"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";
import "./globals.css";

/** Only used if the whole page fails, so it can't rely on anything else. */
export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => reportError(error), [error]);
  return (
    <html lang="en">
      <body>
        <main className="screen lime message-screen">
          <h1>Something went wrong</h1>
          <p>It&apos;s not your fault. Try opening Ajuju again.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="btn">Open Ajuju</a>
        </main>
      </body>
    </html>
  );
}
