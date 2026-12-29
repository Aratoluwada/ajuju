import { cache } from "react";
import type { TournamentCard } from "@/lib/tournaments";

/** Reads an invitation on the server without a login, for previews and the page itself. */
export const readCard = cache(async (code: string): Promise<TournamentCard | null> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !/^[A-Z0-9]{6}$/.test(code)) return null;
  // The first request after the site restarts can be very slow. WhatsApp may keep
  // the first preview it gets, so keep asking for a while.
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(`${url}/rest/v1/rpc/tournament_card`, {
        method: "POST",
        headers: { apikey: key, "content-type": "application/json" },
        body: JSON.stringify({ p_code: code }),
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new Error(`The invitation couldn't be read (${response.status}).`);
      return await response.json();
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
});
