"use client";

import { useEffect } from "react";
import { forgetPlayer, loadPlayer } from "@/lib/player";
import { createClient } from "@/lib/supabase/client";

/** Keeps the player up to date as people log in and out. */
export default function PlayerLoader() {
  useEffect(() => {
    void loadPlayer();
    try {
      const { data } = createClient().auth.onAuthStateChange((event) => {
        // Supabase asks that its own calls are not made inside this callback.
        if (event === "SIGNED_OUT") window.setTimeout(forgetPlayer, 0);
        else if (event === "SIGNED_IN") window.setTimeout(() => void loadPlayer(), 0);
      });
      return () => data.subscription.unsubscribe();
    } catch { /* Supabase isn't configured in this preview. */ }
  }, []);
  return null;
}
