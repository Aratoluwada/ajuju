"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/art";
import FormTop from "@/components/ui/form-top";
import { clearError, closeReports, getOverview, type AdminOverview } from "@/lib/admin";

const REASONS: Record<string, string> = { inappropriate_name: "nickname", harassment: "being mean", cheating: "cheating", other: "something else" };
const when = (date: string) => new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AdminScreen() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getOverview().then(setData, (cause: Error) => setError(cause.message));
  }, []);

  async function act(action: () => Promise<AdminOverview>) {
    setBusy(true);
    setError("");
    try { setData(await action()); } catch (cause) { setError(cause instanceof Error ? cause.message : "Something went wrong."); }
    setBusy(false);
  }

  return (
    <main className="screen">
      <FormTop href="/profile" />
      <h1 className="big-title">Admin</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <div className="stack" role="status" aria-label="Loading"><div className="skeleton" style={{ height: 90 }} /><div className="skeleton" style={{ height: 160 }} /></div>}
      {data && <>
        <dl className="stats flat">
          <div><dt>players</dt><dd>{data.players}</dd></div>
          <div><dt>new this week</dt><dd>{data.newPlayers}</dd></div>
          <div><dt>games this week</dt><dd>{data.games}</dd></div>
        </dl>
        <h2 className="section-title">Reports</h2>
        {data.reports.length === 0 && <p className="section-note">Nothing to look at. A nickname reported by three players is hidden until you check it here.</p>}
        <ul className="admin-list">
          {data.reports.map((report) => (
            <li key={report.id}>
              <div><Avatar id={report.avatar} size={52} /><span><strong>{report.name}</strong><small>@{report.username ?? "no username"}</small></span></div>
              <p>Reported by {report.reporters} {report.reporters === 1 ? "player" : "players"} for {new Intl.ListFormat("en").format(report.reasons.map((reason) => REASONS[reason] ?? reason))}. Latest {when(report.latest)}.</p>
              <div className="admin-actions">
                <button type="button" className="btn" disabled={busy} onClick={() => act(() => closeReports(report.id, true))}>Reset nickname</button>
                <button type="button" className="btn soft" disabled={busy} onClick={() => act(() => closeReports(report.id, false))}>It&apos;s fine</button>
              </div>
            </li>
          ))}
        </ul>
        <h2 className="section-title">App errors</h2>
        {data.errors.length === 0 && <p className="section-note">No crashes. Lovely.</p>}
        <ul className="admin-list">
          {data.errors.map((item) => (
            <li key={item.id}>
              <strong>{item.message}</strong>
              <p>{item.times} {item.times === 1 ? "time" : "times"} on {item.page}, {item.browser}. Last {when(item.lastSeen)}.</p>
              <button type="button" className="btn soft" disabled={busy} onClick={() => act(() => clearError(item.id))}>Fixed, remove it</button>
            </li>
          ))}
        </ul>
      </>}
    </main>
  );
}
