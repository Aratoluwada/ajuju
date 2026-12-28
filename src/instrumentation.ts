import type { Instrumentation } from "next";

/** Sends crashes on the server to the same log as crashes in the browser. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  try {
    await fetch(`${url}/rest/v1/rpc/log_error`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      // The route pattern, such as /room/[code], and never the real address.
      body: JSON.stringify({ p_message: message, p_page: context.routePath, p_browser: "Server" }),
      signal: AbortSignal.timeout(3000),
    });
  } catch { /* the original error is still in the host's own log */ }
};
