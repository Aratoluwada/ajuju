import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FormTop from "@/components/ui/form-top";
import { CONTACT_EMAIL, OPERATOR, POLICIES_READY, POLICIES_UPDATED } from "@/lib/site";

export const metadata: Metadata = { title: "Terms", description: "The rules for playing on Ajuju." };

export default function TermsPage() {
  if (!POLICIES_READY) notFound();
  return (
    <main className="screen legal">
      <FormTop href="/welcome" />
      <h1 className="big-title">Terms</h1>
      <p className="section-note">Last changed on {POLICIES_UPDATED}</p>
      <p className="short">In short: play fair, be kind, and only share quizzes you&apos;re allowed to share. Ajuju is free, and points and stickers are just for fun.</p>

      <h2>About these terms</h2>
      <p>Ajuju is run by {OPERATOR}. By using it, you agree to these terms and to our <Link href="/privacy">privacy policy</Link>. If you don&apos;t agree, please don&apos;t use it.</p>

      <h2>Your age</h2>
      <p>Anyone can play as a guest. You must be at least 13 to make an account, and if you&apos;re under 18, a parent or guardian must agree to these terms for you.</p>

      <h2>Your account</h2>
      <ul>
        <li>Give an email address that belongs to you, and keep your password to yourself.</li>
        <li>Use a nickname, not your full name. Don&apos;t put phone numbers, addresses or social media names in it.</li>
        <li>You can delete your account whenever you like.</li>
      </ul>

      <h2>Playing fair</h2>
      <p>Please don&apos;t:</p>
      <ul>
        <li>use a rude, hateful or misleading nickname</li>
        <li>bully, threaten or bother other players</li>
        <li>cheat, use bots, or make extra accounts to win points</li>
        <li>try to break into Ajuju, overload it or get at other people&apos;s information</li>
      </ul>
      <p>If you see someone doing this, tap their name and report them. We may change a nickname, remove points or a quiz, or close an account that breaks these rules.</p>

      <h2>Your quizzes</h2>
      <p>The questions you write are yours. You let us store them and show them to the people you play with. Only add questions you&apos;re allowed to use, and nothing illegal, hateful or unsuitable for children. If a quiz copies your work without permission, write to us and we&apos;ll look into it.</p>

      <h2>Points and stickers</h2>
      <p>They&apos;re for fun. They have no money value and can&apos;t be sold or swapped. We may correct a score that comes from a mistake or from cheating.</p>

      <h2>Mistakes and changes</h2>
      <p>We check our questions, but some may be wrong or out of date, so don&apos;t rely on them for school work or anything important. We may add, change or remove games, and Ajuju may sometimes be unavailable.</p>

      <h2>Our responsibility</h2>
      <p>Ajuju is free and offered as it is. As far as the law allows, we aren&apos;t responsible for losses that come from using it. Nothing here takes away rights that the law gives you.</p>

      <h2>The law</h2>
      <p>These terms follow the laws of Nigeria.</p>

      <h2>Contact</h2>
      <p>Write to us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. If we change these terms, we&apos;ll update the date at the top, and tell you in the app if it&apos;s a big change.</p>
    </main>
  );
}
