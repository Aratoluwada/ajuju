"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccountActions() {
  const router = useRouter();
  const [label, setLabel] = useState("My account");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || !active) return;
        const { data } = await supabase.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
        if (active) setLabel(data?.username ? `@${data.username}` : data?.display_name ?? "My account");
      } catch {
        // The account label is decorative; the dashboard remains usable.
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function signOut() {
    setBusy(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return <div className="account-actions"><span title={label}>{label}</span><button type="button" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Log out"}</button></div>;
}
