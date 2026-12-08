import type { Metadata } from "next";
import Link from "next/link";
import { DocPage } from "@/components/DocPage";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The rules for using GG.",
};

const TOC: [string, string][] = [
  ["accept", "Agreement"],
  ["who", "Who can join"],
  ["account", "Your account"],
  ["content", "Your content"],
  ["rules", "Rules"],
  ["moderation", "Moderation"],
  ["drops", "Drops and PRO"],
  ["third", "Steam and others"],
  ["liability", "Liability"],
  ["end", "Ending"],
  ["law", "Law"],
];

export default function TermsPage() {
  return (
    <DocPage eyebrow="Legal · draft" title="Terms" accent="of Use." updated="08/12/2026" draft toc={TOC}>
      <h2 id="accept">1. Agreement</h2>
      <p>
        These terms are an agreement between you and {CONTACT.controller} (&quot;GG&quot;, &quot;we&quot;). By creating an
        account or using GG you accept them, our <Link href="/privacy">Privacy Policy</Link> and our{" "}
        <Link href="/guidelines">Community Guidelines</Link>. If you do not agree, do not use GG.
      </p>

      <h2 id="who">2. Who can join</h2>
      <ul>
        <li>You must be at least <strong>13 years old</strong>.</li>
        <li>If you are under 18, your parent or guardian must agree to these terms with you.</li>
        <li>You may have one personal account. Accounts are not for sale or transfer.</li>
        <li>You cannot join if we banned you before, unless we say otherwise.</li>
      </ul>

      <h2 id="account">3. Your account and G TOKEN</h2>
      <ul>
        <li>Give a real email address and keep your password secret. You are responsible for what happens on your account.</li>
        <li>
          Your <strong>G TOKEN</strong> is your unique username. You can change it the first time 3 months after you sign
          up, and after that once every 2 years. We may change a G TOKEN that impersonates someone, breaks the guidelines or
          infringes a trademark.
        </li>
        <li>Tell us right away at <strong>{CONTACT.support}</strong> if you think someone else used your account.</li>
      </ul>

      <h2 id="content">4. Your content</h2>
      <ul>
        <li>You own what you post: POST&apos;s, GP&apos;s, stories, comments and images.</li>
        <li>
          You give GG a worldwide, non-exclusive, royalty-free licence to host, store, show, resize and share that content
          inside GG, only to run and promote the service. The licence ends when you delete the content or your account,
          except for copies other players already shared or that we must keep by law.
        </li>
        <li>
          Only post content you have the right to post. Gameplay footage is usually allowed by game publishers for
          non-commercial sharing, but their rules apply, not ours.
        </li>
        <li>GP&apos;s can be up to 60 seconds. Stories are visible for 24 hours.</li>
      </ul>

      <h2 id="rules">5. Rules</h2>
      <p>
        Follow the <Link href="/guidelines">Community Guidelines</Link>. In short, do not: harass, threaten or hate on
        anyone; post sexual content involving minors (we report it to the authorities); impersonate people; share
        someone&apos;s private information; cheat, sell or boost accounts, or fake gg, skill scores or Steam data; spam or
        scam; break the law; or attack, scrape or overload GG.
      </p>

      <h2 id="moderation">6. Moderation, suspensions and appeals</h2>
      <ul>
        <li>Players can report content and players. Some words are flagged automatically to our admins.</li>
        <li>
          A person on our team reviews every flag. Nothing suspends you automatically. We may hide content, suspend an
          account for a set time, or ban it, depending on how serious and repeated the problem is.
        </li>
        <li>
          When we act on your account we tell you why. While suspended you can log in and read, but cannot post, comment,
          give gg, follow or send ALLY requests.
        </li>
        <li>
          You can appeal within 30 days by writing to <strong>{CONTACT.appeals}</strong> with your G TOKEN. A different
          admin from the one who decided reviews the appeal, and we aim to answer within 14 days.
        </li>
        <li>We may act without warning for illegal content, threats to safety, or abuse of GG itself.</li>
      </ul>

      <h2 id="drops">7. Drops, cosmetics and the PRO tag</h2>
      <ul>
        <li>
          You earn a drop (a profile cosmetic) for every 25 gg you receive from other players. Each player&apos;s gg on a
          post counts once, and your own gg never counts.
        </li>
        <li>
          Drops and cosmetics are a licence to use them in GG. They have no money value, cannot be bought, sold or traded,
          and may change. Getting gg through fake accounts or deals voids them.
        </li>
        <li>
          The PRO tag shows that our team verified a player. We decide who gets it, it cannot be bought, and we can remove
          it.
        </li>
      </ul>

      <h2 id="third">8. Steam, streaming sites and other services</h2>
      <p>
        You can link Steam and add Twitch, YouTube or Kick links. Those services have their own terms and we are not
        responsible for them. GG is not affiliated with or endorsed by Valve, Twitch, YouTube, Kick or any game publisher;
        game names and art belong to their owners.
      </p>
      <p>
        The skill score is an estimate from the data available to us. It is for fun and comparison, not an official
        ranking, and it can change as we improve the model.
      </p>

      <h2 id="liability">9. Our service and liability</h2>
      <p>
        GG is a student-built beta, provided &quot;as is&quot;. We work to keep it running and secure, but we do not promise
        it will always be available or error-free. To the extent the law allows, GG is not liable for indirect losses or
        for content posted by players. Nothing in these terms limits rights you have under consumer protection law.
      </p>

      <h2 id="end">10. Ending</h2>
      <p>
        You can stop using GG and ask us to delete your account at any time (see the{" "}
        <Link href="/privacy#delete">Privacy Policy</Link>). We can suspend or close accounts that break these terms, as
        described in section 6, and we can change or end the service with reasonable notice.
      </p>

      <h2 id="law">11. Changes and law</h2>
      <p>
        We will tell you in GG before material changes to these terms take effect. These terms are governed by the laws of
        the State of Israel, and the competent courts in Israel have jurisdiction, except where your local law gives you
        the right to bring a claim where you live. Questions: <strong>{CONTACT.support}</strong>.
      </p>
    </DocPage>
  );
}
