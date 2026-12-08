import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What GG collects, why, how long we keep it, and your rights.",
};

const TOC: [string, string][] = [
  ["who", "Who we are"],
  ["collect", "What we collect"],
  ["steam", "Steam data"],
  ["use", "How we use it"],
  ["share", "Who sees it"],
  ["keep", "Retention"],
  ["delete", "Deletion"],
  ["rights", "Your rights"],
  ["age", "Age"],
  ["security", "Security"],
  ["contact", "Contact"],
];

export default function PrivacyPage() {
  return (
    <DocPage eyebrow="Legal · draft" title="Privacy" accent="Policy." updated="08/12/2026" draft toc={TOC}>
      <p>
        GG is a social network for players: one player card, one skill score across your games, and the posts, GP&apos;s
        and stories you share. This policy explains what personal data we collect, why, how long we keep it and what you
        can ask us to do with it. It is written to meet the Israeli Privacy Protection Law, 5741-1981 (including Amendment
        13) and its regulations, and, for players in the European Economic Area and the UK, the GDPR.
      </p>

      <h2 id="who">Who we are</h2>
      <p>
        The controller of your data is {CONTACT.controller}. For any privacy question, write to{" "}
        <strong>{CONTACT.privacy}</strong>.
      </p>

      <h2 id="collect">What we collect</h2>
      <h3>You give us</h3>
      <ul>
        <li><strong>Account:</strong> email address and password. Passwords are stored only as a secure hash by our auth provider.</li>
        <li><strong>Player card:</strong> G TOKEN (username), display name, bio, avatar, the platforms you play on and your handles there, and the games you play and favour.</li>
        <li><strong>What you post:</strong> POST&apos;s, GP&apos;s (video clips), stories, comments, captions, and the game you tag.</li>
        <li><strong>Social activity:</strong> gg you give, players you follow, ALLY requests, reports you send.</li>
        <li><strong>ON AIR:</strong> the Twitch, YouTube or Kick link and title you add when you go live.</li>
        <li><strong>PRO tag requests:</strong> the note you send when you ask for the PRO tag.</li>
      </ul>
      <h3>We create</h3>
      <ul>
        <li><strong>Activity data:</strong> which GP&apos;s you watched (for view counts and recommendations), gg received, and the drops and cosmetics you earned.</li>
        <li><strong>Skill score:</strong> your GG score, percentile and player type (Skilled or Persistent), calculated from your game data.</li>
        <li><strong>Safety records:</strong> automatic flags on language, reports about you, and moderation decisions (suspensions, bans, hidden content) with their reasons.</li>
      </ul>
      <h3>Collected automatically</h3>
      <ul>
        <li><strong>Cookies:</strong> only the cookies needed to keep you logged in and secure. We do not use advertising cookies.</li>
        <li><strong>Technical logs:</strong> IP address, browser and request logs kept by our hosting and database providers for security and debugging.</li>
      </ul>

      <h2 id="steam">Steam data</h2>
      <p>
        Linking Steam is optional. When you link it, we receive your <strong>SteamID64</strong> and, through the Steam Web
        API, the public parts of your Steam profile: the games you own, your playtime, when you last played, and the
        achievements you unlocked (with how rare they are globally). Your Steam profile and game details must be public on
        Steam for this to work. We never see your Steam password.
      </p>
      <p>
        We use this data to calculate your skill score and player type, to suggest games, rivals and teammates, and to fill
        your Rotation. Game data refreshes periodically while Steam is linked. You can unlink Steam at any time; we then
        stop collecting new Steam data and delete the Steam data we stored within 30 days. GG is not affiliated with or
        endorsed by Valve.
      </p>
      <p>
        For research on the skill score we may also use public, anonymised gaming datasets (for example from Kaggle). These
        do not identify you.
      </p>

      <h2 id="use">How we use it, and why we are allowed to</h2>
      <ul>
        <li><strong>Running GG</strong> (your account, profile, feed, posts, gg, drops): needed to provide the service you signed up for (GDPR art. 6(1)(b)).</li>
        <li><strong>Skill score from Steam:</strong> your consent, given when you link Steam. Unlinking withdraws it (art. 6(1)(a)).</li>
        <li><strong>Safety and moderation</strong> (flags, reports, suspensions): our legitimate interest in a safe community and our legal duties (art. 6(1)(f) and (c)).</li>
        <li><strong>Security and fixing bugs:</strong> our legitimate interest in keeping GG working and secure.</li>
      </ul>
      <p>We do not sell your data and we do not show third-party ads.</p>
      <p>
        Moderation is reviewed by people. Bad language is flagged to our admins; nothing suspends you automatically. The
        skill score is an automated calculation, but it does not have legal or similarly significant effects on you, and
        you can ask us how it was calculated.
      </p>

      <h2 id="share">Who sees your data</h2>
      <ul>
        <li><strong>Everyone, including logged-out visitors:</strong> your player card (G TOKEN, display name, bio, avatar, platforms, games, skill score, player type, PRO tag, cosmetics) and ON AIR link.</li>
        <li><strong>Logged-in players:</strong> your POST&apos;s, GP&apos;s, stories (for 24 hours), comments, gg, followers and accepted ALLY bonds.</li>
        <li><strong>Only you and our admins:</strong> your email, reports you sent, PRO tag requests, and moderation records.</li>
        <li>
          <strong>Service providers</strong> who process data for us under contract: Supabase (database, login and file
          storage) and Vercel (hosting). Their servers may be outside Israel and the EEA; transfers rely on adequacy
          decisions (Israel is recognised as adequate by the EU) or standard contractual clauses.
        </li>
        <li><strong>Authorities,</strong> only when the law requires it.</li>
      </ul>

      <h2 id="keep">How long we keep it</h2>
      <ul>
        <li><strong>Account and player card:</strong> while your account exists.</li>
        <li><strong>Stories:</strong> visible for 24 hours, then hidden from everyone but you and our admins; stored stories are deleted within 30 days.</li>
        <li><strong>POST&apos;s, GP&apos;s and comments:</strong> until you delete them or delete your account.</li>
        <li><strong>Steam data:</strong> while Steam is linked, deleted within 30 days of unlinking.</li>
        <li><strong>Moderation records:</strong> up to 12 months after the decision, longer only if needed for an open appeal or a legal claim.</li>
        <li><strong>Technical logs:</strong> as kept by our providers, typically up to 30 days.</li>
      </ul>

      <h2 id="delete">Deleting your data</h2>
      <p>
        You can delete any POST, GP, story or comment yourself. To delete your whole account, write to{" "}
        <strong>{CONTACT.privacy}</strong> from the email on your account (a delete button in Settings is coming). We delete
        your account, player card, content, gg, follows, ALLY bonds, cosmetics and Steam data within 30 days. Copies in
        backups disappear as the backups expire.
      </p>

      <h2 id="rights">Your rights</h2>
      <p>Under Israeli law and the GDPR you can ask us to:</p>
      <ul>
        <li>show you the data we hold about you (access, section 13 of the Israeli law and art. 15 GDPR);</li>
        <li>correct data that is wrong or incomplete (section 14, art. 16);</li>
        <li>delete your data (art. 17), or limit how we use it (art. 18);</li>
        <li>give you a copy in a common format (portability, art. 20);</li>
        <li>stop using it where we rely on legitimate interest (art. 21), or withdraw consent (unlink Steam) at any time.</li>
      </ul>
      <p>
        We answer within 30 days. You can also complain to the Israeli Privacy Protection Authority, or to the data
        protection authority where you live in the EEA or UK.
      </p>

      <h2 id="age">Minimum age and young players</h2>
      <p>
        You must be <strong>at least 13</strong> to use GG. If you are under 18, please use GG with your parent&apos;s or
        guardian&apos;s permission and show them this policy. In some EEA countries the age to consent on your own is up to
        16; there, a parent must agree for you. If we learn that a player is under 13, we delete the account. Parents who
        think their child under 13 signed up can write to <strong>{CONTACT.privacy}</strong>.
      </p>

      <h2 id="security">Security</h2>
      <p>
        Data is encrypted in transit (HTTPS). Database rules let each player change only their own data, admin tools have
        a second lock, and secrets are never stored in our public code. No system is perfect: if a breach affects you, we
        will tell you and the authorities as the law requires.
      </p>

      <h2 id="contact">Changes and contact</h2>
      <p>
        If we change this policy in a way that matters, we will tell you in GG before it takes effect. Questions or
        requests: <strong>{CONTACT.privacy}</strong>. See also our <Link href="/terms">Terms of Use</Link> and{" "}
        <Link href="/guidelines">Community Guidelines</Link>.
      </p>
    </DocPage>
  );
}
