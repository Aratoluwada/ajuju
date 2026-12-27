import Link from "next/link";
import MessageScreen from "@/components/ui/message-screen";

/** Shown while a quiz loads, or when it can't be opened. */
export default function PackStatus({ status }: { status: "loading" | "missing" | "failed" }) {
  if (status === "loading") {
    return (
      <main className="screen" role="status" aria-label="Loading">
        <div className="skeleton" style={{ width: 48, height: 48 }} />
        <div className="skeleton" style={{ height: 160 }} />
        <div className="skeleton" style={{ height: 90 }} />
        <div className="skeleton" style={{ height: 90 }} />
      </main>
    );
  }
  return (
    <MessageScreen art="pack" title={status === "missing" ? "We can't find that quiz" : "It didn't load"}>
      <p>{status === "missing" ? "It may have been deleted, or it belongs to someone else." : "Check your connection, then try again."}</p>
      <div className="stack">
        {status === "failed" && <button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button>}
        <Link href="/questions" className={`btn ${status === "failed" ? "soft" : ""}`}>Your questions</Link>
      </div>
    </MessageScreen>
  );
}
