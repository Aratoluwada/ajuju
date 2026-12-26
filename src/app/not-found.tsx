import Link from "next/link";
import MessageScreen from "@/components/ui/message-screen";

export default function NotFound() {
  return (
    <MessageScreen art="trivia" title="We can't find that page">
      <p>The link may be old or mistyped.</p>
      <div className="stack"><Link href="/" className="btn">Back to games</Link></div>
    </MessageScreen>
  );
}
