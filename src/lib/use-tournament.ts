"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getTournament, type Tournament } from "@/lib/tournaments";

// Every refresh also says "I'm here", which has to happen within 45 seconds.
const REFRESH_LIVE_MS = 20_000;
const REFRESH_FALLBACK_MS = 5_000;

/** Keeps a tournament up to date for as long as the screen is open. */
export function useTournament(code: string) {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [live, setLive] = useState(false);
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const accept = useCallback((next: Tournament | null) => {
    // Replies can arrive out of order. Keep the newest.
    setTournament((current) => (next && current && next.serverNow < current.serverNow ? current : next));
    setLoaded(true);
    setOffline(false);
  }, []);

  const refresh = useCallback(async () => {
    try { accept(await getTournament(code)); }
    catch { setOffline(true); setLoaded(true); }
  }, [accept, code]);

  useEffect(() => {
    const first = window.setTimeout(refresh, 0);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [refresh]);

  const id = tournament?.id;
  const open = tournament?.status === "lobby" || tournament?.status === "active";
  // Someone watching a live game isn't told about every point, so they ask.
  const watching = tournament?.status === "active" && tournament.format === "live" && !tournament.room;
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(refresh, live && !watching ? REFRESH_LIVE_MS : REFRESH_FALLBACK_MS);
    return () => window.clearInterval(timer);
  }, [open, live, watching, refresh]);

  // Realtime only says "something changed". The rest comes from getTournament.
  useEffect(() => {
    if (!id || !open) return;
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.realtime.setAuth().then(() => {
      if (!active) return;
      channel = supabase
        .channel(`tournament-${id}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "tournaments", filter: `id=eq.${id}` }, () => { void refresh(); })
        .subscribe((status) => {
          if (!active) return;
          setLive(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") void refresh();
        });
    });
    return () => {
      active = false;
      setLive(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [id, open, refresh]);

  async function act(action: () => Promise<Tournament>) {
    setBusy(true);
    setError("");
    try {
      const next = await action();
      accept(next);
      return next;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
      void refresh();
      return null;
    } finally { setBusy(false); }
  }

  return { tournament, loaded, offline, busy, error, refresh, act };
}
