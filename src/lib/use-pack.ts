"use client";

import { useEffect, useState } from "react";
import { getPack, type Pack } from "@/lib/packs";

type State = { status: "loading" | "missing" | "failed"; pack: null } | { status: "ready"; pack: Pack };

/** One of the player's own sets of questions. */
export function usePack(id: string | null): State {
  const [state, setState] = useState<State>({ status: "loading", pack: null });
  useEffect(() => {
    if (!id) return;
    let active = true;
    getPack(id).then(
      (pack) => { if (active) setState(pack ? { status: "ready", pack } : { status: "missing", pack: null }); },
      () => { if (active) setState({ status: "failed", pack: null }); },
    );
    return () => { active = false; };
  }, [id]);
  return state;
}
