"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccountActions() {
  const router = useRouter();
  const [label, setLabel] = useState("My account");
  const [isGuest, setIsGuest] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!user) {
          if (active) setIsGuest(true);
          return;
        }

        const { data } = await supabase
          .from("profiles")
          .select("display_name, username")
          .eq("id", user.id)
          .maybeSingle();

        if (active) {
          setIsGuest(false);
          setLabel(data?.username ? `@${data.username}` : data?.display_name ?? "My account");
        }
      } catch {
        if (active) setIsGuest(true);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  async function signOut() {
    setBusy(true);
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (isGuest) {
    return <div className="account-actions"><Link className="account-create-link" href="/signup">Create account</Link></div>;
  }

  return (
    <div className="account-actions">
      <Link className="account-profile-link" href="/profile" title="Your profile">{label}</Link>
      <button type="button" onClick={signOut} disabled={busy}>
        {busy ? "Signing out…" : "Log out"}
      </button>
    </div>
  );
}
