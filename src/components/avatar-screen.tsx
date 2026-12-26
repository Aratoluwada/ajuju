"use client";

import Link from "next/link";
import AvatarPicker from "@/components/ui/avatar-picker";
import FormTop from "@/components/ui/form-top";
import { setAvatar, usePlayer } from "@/lib/player";

export default function AvatarScreen() {
  const { avatar } = usePlayer();
  return (
    <main className="screen">
      <FormTop href="/profile" />
      <h1 className="big-title">Pick your player</h1>
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <div className="push-down"><Link href="/profile" className="btn">Done</Link></div>
    </main>
  );
}
