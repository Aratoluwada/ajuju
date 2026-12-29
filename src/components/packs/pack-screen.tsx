"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/ui/account-sheet";
import { Avatar, Sticker } from "@/components/ui/art";
import GameTop from "@/components/ui/game-top";
import { deletePack } from "@/lib/packs";
import { usePlayer } from "@/lib/player";
import { usePack } from "@/lib/use-pack";
import { useRoomEntry } from "@/lib/use-room-entry";
import PackStatus from "./pack-status";

/** One quiz: play it, practise it, change it or delete it. */
export default function PackScreen({ id }: { id: string }) {
  const router = useRouter();
  const { avatar } = usePlayer();
  const { status, pack } = usePack(id);
  const room = useRoomEntry();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (status !== "ready") return <PackStatus status={status} />;

  async function remove() {
    setBusy(true);
    try {
      await deletePack(id);
      router.replace("/questions");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong.");
      setConfirm(false);
      setBusy(false);
    }
  }

  return (
    <main className="screen cover pink">
      <div className="cover-top">
        <GameTop href="/questions" label="Back to your questions" />
        <Sticker art="pack" size={220} tilt={-6} />
      </div>
      <div className="cover-body">
        <h1>{pack.title}</h1>
        <p>{pack.questions.length} questions. {pack.questions.length > 10 ? "Each round picks 10 of them." : "You'll be asked all of them."}</p>
        <div className="ways">
          <button type="button" className="way dark" disabled={room.busy !== null} onClick={() => room.startPack(id)}>
            <span><strong>{room.busy ? "Making your room" : "With friends"}</strong><small>For 2 to 8 players</small></span>
            <span className="avatar-pile" aria-hidden="true"><Avatar id={1} size={54} /><Avatar id={6} size={54} /></span>
          </button>
          <Link href={`/questions/${id}/practise`} className="way">
            <span><strong>Practise alone</strong><small>No clock, good for studying</small></span>
            <Avatar id={avatar} size={62} />
          </Link>
          <Link href={`/tournaments/new?quiz=${id}`} className="way small">
            <span><strong>Tournament</strong><small>For your whole group chat</small></span>
            <Sticker art="trophy" size={54} tilt={6} />
          </Link>
        </div>
        {(room.error || error) && <p className="error" role="alert">{room.error || error}</p>}
        <nav className="me-links" aria-label="This quiz">
          <Link href={`/questions/${id}/edit`}>Change the questions</Link>
          <button type="button" onClick={() => setConfirm(true)}>Delete this quiz</button>
        </nav>
      </div>
      {confirm && (
        <Sheet label="Delete this quiz?" onClose={() => setConfirm(false)}>
          <h2>Delete this quiz?</h2>
          <p>All {pack.questions.length} questions will be gone for good.</p>
          <div className="stack">
            <button type="button" className="btn" onClick={() => setConfirm(false)}>Keep it</button>
            <button type="button" className="btn soft" disabled={busy} onClick={remove}>{busy ? "Deleting" : "Delete quiz"}</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
