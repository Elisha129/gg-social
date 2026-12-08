import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Answers about your GG account, G TOKEN, GP's, stories, drops, the PRO tag and safety.",
};

const TOC: [string, string][] = [
  ["account", "Account"],
  ["g-token", "G TOKEN"],
  ["gps", "GP's"],
  ["stories", "Stories"],
  ["drops", "Drops"],
  ["pro", "PRO tag"],
  ["reporting", "Reporting"],
  ["suspensions", "Suspensions and appeals"],
  ["contact", "Contact"],
];

function Q({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <>
      <h3>{q}</h3>
      {children}
    </>
  );
}

export default function HelpPage() {
  return (
    <DocPage eyebrow="Support" title="Help" accent="Center." updated="08/12/2026" toc={TOC}>
      <p>
        Quick answers to the most common questions. Can&apos;t find yours? Write to <strong>{CONTACT.support}</strong>.
      </p>

      <h2 id="account">Account</h2>
      <Q q="How do I sign up?">
        <p>
          Go to <Link href="/signup">Sign up</Link>, pick a display name and a G TOKEN, and enter your email and a password
          of at least 8 characters. If we ask you to confirm your email, open the link we send you, then{" "}
          <Link href="/login">log in</Link>. You must be at least 13 to join.
        </p>
      </Q>
      <Q q="The confirmation link sent me to the login page.">
        <p>That is normal when you open the link in a different browser or app. Your email is confirmed: just log in.</p>
      </Q>
      <Q q="How do I edit my player card?">
        <p>
          Open Settings to change your display name, bio, avatar (PNG, JPG, WEBP or GIF, up to 2 MB), platforms and the
          games you play.
        </p>
      </Q>
      <Q q="I forgot my password.">
        <p>Write to {CONTACT.support} from your account email and we will help you get back in.</p>
      </Q>
      <Q q="How do I delete my account?">
        <p>
          Write to {CONTACT.privacy} from your account email. We delete your account and content within 30 days. Details
          are in the <Link href="/privacy#delete">Privacy Policy</Link>.
        </p>
      </Q>

      <h2 id="g-token">G TOKEN</h2>
      <p>
        Your G TOKEN is your unique username, the @name in your profile link. It uses 3 to 20 lowercase letters, numbers or
        underscores.
      </p>
      <ul>
        <li><strong>First change:</strong> allowed 3 months after you sign up.</li>
        <li><strong>After that:</strong> once every 2 years.</li>
      </ul>
      <p>
        If you try too early, Settings tells you the date you can change it again. Choose carefully: other players find
        and tag you by it. A G TOKEN that impersonates someone or breaks the guidelines can be changed by our team.
      </p>

      <h2 id="gps">Posting GP&apos;s</h2>
      <p>GP&apos;s are your gameplay clips, shown in a vertical feed.</p>
      <ul>
        <li>A GP can be up to <strong>60 seconds</strong> long. Longer videos are not accepted: trim the clip first.</li>
        <li>Video formats: MP4, WEBM or MOV, up to 50 MB.</li>
        <li>Tag the game so players who play it see your GP.</li>
        <li>Choose what you watch in the GP feed: your games, games you pick, or everything.</li>
      </ul>
      <p>
        Text-only and image updates are POST&apos;s (up to 1,000 characters). Comments are up to 500 characters.
      </p>

      <h2 id="stories">Stories</h2>
      <ul>
        <li>Stories are photos or short videos that disappear after <strong>24 hours</strong>.</li>
        <li>Players you follow with a new story have a ring around their avatar at the top of your feed.</li>
        <li>Only logged-in players can see stories. You can delete your story before it expires.</li>
      </ul>

      <h2 id="drops">Drops</h2>
      <p>Drops are cosmetics for your profile: frames, backgrounds, name colours, badges and effects.</p>
      <ul>
        <li>You get one drop for every <strong>25 gg</strong> you receive from other players.</li>
        <li>Each player&apos;s gg on a post counts once, even if they remove it and gg again. Your own gg never counts.</li>
        <li>Rarity: 80% Common, 19% Epic, 1% Legendary.</li>
        <li>You only get items you don&apos;t have yet. Equip one item per slot from your profile.</li>
        <li>Drops can&apos;t be bought, sold or traded. gg from fake accounts can void them.</li>
      </ul>

      <h2 id="pro">PRO tag</h2>
      <p>
        The PRO tag next to a name means our team verified that player: a known creator, pro or standout member of the
        community. Our admins review requests and active players. It can&apos;t be bought, and it can be removed if the
        player breaks the guidelines.
      </p>

      <h2 id="reporting">Reporting</h2>
      <p>
        See something that breaks the <Link href="/guidelines">Community Guidelines</Link>? Use <strong>Report</strong> on
        the post, comment or profile and pick a reason. Reports are private: the player does not learn who reported them.
        A person on our team reviews every report. Some words are also flagged automatically for review, but nothing is
        removed or suspended without a person deciding.
      </p>
      <p>If someone is in danger, contact local emergency services first.</p>

      <h2 id="suspensions">Suspensions and appeals</h2>
      <ul>
        <li><strong>Hidden content:</strong> a post or comment that breaks the guidelines can be hidden from others.</li>
        <li>
          <strong>Suspension:</strong> for a set time you can log in and read, but you cannot post, comment, give gg, follow
          or send ALLY requests. It ends on its own at the end date.
        </li>
        <li><strong>Ban:</strong> for serious or repeated problems, the account is closed for good.</li>
      </ul>
      <p>
        <strong>Think we got it wrong?</strong> Appeal within 30 days: write to <strong>{CONTACT.appeals}</strong> with your
        G TOKEN and what happened. A different admin reviews it, and we aim to answer within 14 days. The rules are in the{" "}
        <Link href="/terms#moderation">Terms of Use</Link>.
      </p>

      <h2 id="contact">Contact</h2>
      <ul>
        <li>Help with your account: <strong>{CONTACT.support}</strong></li>
        <li>Privacy and data requests: <strong>{CONTACT.privacy}</strong></li>
        <li>Appeals: <strong>{CONTACT.appeals}</strong></li>
      </ul>
    </DocPage>
  );
}
