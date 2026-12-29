import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FormTop from "@/components/ui/form-top";
import { CONTACT_EMAIL, OPERATOR, POLICIES_READY, POLICIES_UPDATED } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", description: "What Ajuju keeps about you, why, and how to delete it." };

export default function PrivacyPage() {
  if (!POLICIES_READY) notFound();
  const contact = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <main className="screen legal">
      <FormTop href="/welcome" />
      <h1 className="big-title">Privacy policy</h1>
      <p className="section-note">Last changed on {POLICIES_UPDATED}</p>
      <p className="short">In short: guests don&apos;t give us any personal details. If you make an account, we keep your email, your nickname and your game results so the app works. We don&apos;t show ads, we don&apos;t sell anything about you, and you can delete your account at any time.</p>

      <h2>Who we are</h2>
      <p>Ajuju is run by {OPERATOR}. We decide what is collected here and why, which makes us the data controller under the Nigeria Data Protection Act 2023. Write to us at {contact}.</p>

      <h2>If you play as a guest</h2>
      <p>Your avatar, stickers and scores stay in your browser. They aren&apos;t sent to us, and clearing your browser removes them.</p>

      <h2>If you make an account</h2>
      <p>We keep:</p>
      <ul>
        <li>your email address, and your password in a scrambled form that nobody can read</li>
        <li>your nickname, username, country and avatar</li>
        <li>whether you&apos;re 13 to 17 or 18 and over, and that a parent or guardian agreed if you&apos;re under 18. We ask when you were born, but we don&apos;t save the date.</li>
        <li>your stickers, scores, points and the games you&apos;ve played</li>
        <li>the quizzes you make</li>
        <li>reports you send about other players, and reports about you</li>
      </ul>

      <h2>Collected from everyone</h2>
      <ul>
        <li>Our servers note technical details of each visit, such as your IP address and browser. This keeps the app running and helps us stop abuse.</li>
        <li>If the app crashes, we save the error message, the page and the type of browser. We don&apos;t save who you are.</li>
      </ul>

      <h2>Why we use it</h2>
      <p>To let you log in, play with friends, keep your progress and appear on leaderboards, to keep players safe, and to fix problems. We rely on your agreement when you make an account, on needing the information to give you the service, and on our fair interest in keeping Ajuju safe and working.</p>

      <h2>What other people can see</h2>
      <ul>
        <li>Your nickname, avatar and points can appear on leaderboards, which anyone can open. You can turn this off in Me, under Nickname and country.</li>
        <li>People in the same room see your nickname, avatar and answers.</li>
        <li>People in a tournament see your nickname, avatar and score. Anyone with its link can see its name and who is hosting it.</li>
        <li>People who play your quiz see its questions.</li>
        <li>Nobody else sees your email address or username.</li>
      </ul>

      <h2>Who helps us run it</h2>
      <p>Supabase stores accounts and game data, on servers in Ireland. Pxxl Space hosts the website. They handle your information for us and may not use it for anything else. This means your information leaves Nigeria. We may also have to share information if the law requires it.</p>

      <h2>Cookies</h2>
      <p>We only use the ones the app needs: to keep you logged in, and to remember that you chose to play as a guest. There are no advertising or tracking cookies.</p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Your account details, results and quizzes: until you delete your account.</li>
        <li>Crash reports: up to 90 days after the last time the crash happened.</li>
        <li>After you delete your account, records of matches you shared with other players stay, without your name or email.</li>
      </ul>

      <h2>Children</h2>
      <p>Under-13s can&apos;t make an account, but can play as a guest. If you&apos;re 13 to 17, a parent or guardian has to agree first. Parents can ask us to show them, correct or delete their child&apos;s information, or can take back their permission, by writing to {contact}. If we learn that a child has an account without permission, we&apos;ll delete it.</p>

      <h2>Your rights</h2>
      <p>You can ask us for a copy of your information, or ask us to correct it, delete it, stop using it or move it somewhere else. You can take back your agreement at any time. To delete everything yourself, open Me, then Nickname and country, then Delete my account. For anything else, write to {contact}. We&apos;ll reply within 30 days.</p>
      <p>If you&apos;re not happy with our answer, you can complain to the Nigeria Data Protection Commission at <a href="https://ndpc.gov.ng" rel="noreferrer">ndpc.gov.ng</a>.</p>

      <h2>Keeping it safe</h2>
      <p>Everything you send is encrypted on the way, and players can only reach their own information. No service is perfectly safe. If something goes wrong that puts you at risk, we&apos;ll tell you.</p>

      <h2>Changes</h2>
      <p>If we change this page, we&apos;ll update the date at the top. If the change is a big one, we&apos;ll tell you in the app first.</p>
    </main>
  );
}
