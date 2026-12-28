import { createClient } from "@/lib/supabase/client";

const MAX_PER_VISIT = 5;
let sent = 0;

/** Room codes and ids are left out, so an error never points to a person. */
export const cleanPage = (path: string) => path
  .split("?")[0]
  .replace(/\/room\/[^/]+/, "/room/[code]")
  .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "[id]");

const cleanMessage = (message: string) => message
  .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "[id]")
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]");

/** Browser extensions, dropped connections and harmless browser notices. */
const IGNORE = /extension:\/\/|ResizeObserver|AbortError|aborted|Failed to fetch|Load failed|NetworkError|network error|Loading chunk/i;

function browserName(agent: string) {
  const name = agent.match(/(SamsungBrowser|OPR|EdgA?|Firefox|CriOS|Chrome)\/(\d+)/) ?? agent.match(/(Version)\/(\d+).*Safari/);
  const system = /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iOS" : /Windows/.test(agent) ? "Windows" : /Mac/.test(agent) ? "Mac" : "other";
  return `${name ? `${name[1] === "Version" ? "Safari" : name[1]} ${name[2]}` : "Unknown"} on ${system}`;
}

/** Tells the admin page about a crash. It never gets in the player's way. */
export function reportError(error: unknown) {
  try {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    if (!message || IGNORE.test(message) || sent >= MAX_PER_VISIT) return;
    sent += 1;
    void createClient().rpc("log_error", {
      p_message: cleanMessage(message), p_page: cleanPage(window.location.pathname), p_browser: browserName(navigator.userAgent),
    }).then(() => undefined, () => undefined);
  } catch { /* nothing more we can do */ }
}
