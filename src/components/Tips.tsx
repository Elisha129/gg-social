import { HelpTip } from "./HelpTip";

/*
 * One-time help tips (proposal-guardrails §3). Copy owned by ux-writer, kept here so it is
 * reviewed in one place. Each tip shows once per browser until "Got it".
 */

export function SocialTip({ className }: { className?: string }) {
  return (
    <HelpTip id="gg-follow-ally" title="gg, SCOUT, ALLY" className={className}>
      <b className="text-frost">gg</b> a post you rate: it counts toward their next drop. <b className="text-frost">Scout</b> a player to see their posts in
      your feed. <b className="text-frost">ALLY</b> goes both ways: they accept, and you count as allies on each other&apos;s profile.
    </HelpTip>
  );
}

export function DropTip({ into, per, className }: { into: number; per: number; className?: string }) {
  return (
    <HelpTip id="drop-progress" title={`${into}/${per} gg to your next drop`} className={className}>
      Every {per} gg other players give your posts drops a random cosmetic for your card. Your own gg and repeat gg don&apos;t count.
    </HelpTip>
  );
}

export function PlayerTypeTip({ className }: { className?: string }) {
  return (
    <HelpTip id="skilled-persistent" title="Skilled vs Persistent" className={className}>
      <b className="text-frost">Skilled</b>: your achievements beat what your hours predict. <b className="text-frost">Persistent</b>: your score is
      built on hours and dedication. Both rank on the same GG score.
    </HelpTip>
  );
}

export function ProTip({ className }: { className?: string }) {
  return (
    <HelpTip id="pro-tag" title="The PRO tag" className={className}>
      PRO marks a player GG has checked: a pro player, creator or game expert. Their answers in Ask count as expert answers. Request it in Edit card.
    </HelpTip>
  );
}
