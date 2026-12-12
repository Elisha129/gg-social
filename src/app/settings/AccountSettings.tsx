"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { changeEmail, changePassword, deleteAccount, unblockPlayer, type AccountState } from "@/app/account/actions";
import { Avatar } from "@/components/Avatar";
import type { ProfileLite } from "@/lib/types";

function Note({ s }: { s: AccountState }) {
  if (s.error) return <p role="alert" className="rounded-2xl bg-pink/15 px-4 py-2 text-sm text-pink">{s.error}</p>;
  if (s.message) return <p role="status" className="rounded-2xl bg-cyan/10 px-4 py-2 text-sm text-cyan">{s.message}</p>;
  return null;
}

function Block({ title, children, id }: { title: string; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="glass rounded-[24px] p-5 sm:p-6">
      <h3 id={id} className="eyebrow mb-3">{title}</h3>
      {children}
    </section>
  );
}

/** Account: email, password, blocked players and account deletion. */
export function AccountSettings({ email, username, blocked }: { email: string; username: string; blocked: ProfileLite[] }) {
  const [emailState, emailAction, emailPending] = useActionState(changeEmail, {});
  const [pwState, pwAction, pwPending] = useActionState(changePassword, {});
  const [delState, delAction, delPending] = useActionState(deleteAccount, {});
  const [list, setList] = useState(blocked);
  const [unblocking, start] = useTransition();
  const [danger, setDanger] = useState(false);

  return (
    <div id="account" data-settings-group className="mt-10 scroll-mt-24 space-y-4">
      <h2 className="type-poster text-4xl">Account</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <Block title="Email" id="acc-email">
          <form action={emailAction} className="space-y-3">
            <p className="text-sm text-muted">
              Now: <span className="text-frost">{email}</span>
            </p>
            <input name="email" type="email" required autoComplete="email" placeholder="New email" aria-label="New email" className="field-line w-full" />
            <Note s={emailState} />
            <button disabled={emailPending} className="btn-ghost w-full">{emailPending ? "Sending…" : "Change email"}</button>
          </form>
        </Block>

        <Block title="Password" id="acc-pw">
          <form action={pwAction} className="space-y-3">
            <input name="current" type="password" required autoComplete="current-password" placeholder="Current password" aria-label="Current password" className="field-line w-full" />
            <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="New password (8+ characters)" aria-label="New password" className="field-line w-full" />
            <input name="confirm" type="password" required minLength={8} autoComplete="new-password" placeholder="New password again" aria-label="New password again" className="field-line w-full" />
            <Note s={pwState} />
            <button disabled={pwPending} className="btn-ghost w-full">{pwPending ? "Saving…" : "Change password"}</button>
          </form>
        </Block>
      </div>

      <Block title="Blocked players" id="acc-blocked">
        {list.length === 0 ? (
          <p className="text-sm text-muted">Nobody. To block someone, open their profile and tap Block.</p>
        ) : (
          <ul className="divide-y divide-line/60">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <Avatar profile={p} size="sm" />
                <Link href={`/u/${p.username}`} className="min-w-0 flex-1 truncate font-bold hover:underline">
                  {p.display_name} <span className="font-mono text-xs font-normal text-muted">@{p.username}</span>
                </Link>
                <button
                  type="button"
                  disabled={unblocking}
                  onClick={() =>
                    start(async () => {
                      const r = await unblockPlayer(p.id, p.username);
                      if (!r.error) setList((l) => l.filter((x) => x.id !== p.id));
                    })
                  }
                  className="rounded-full px-3 py-1 text-xs font-bold ring-1 ring-frost/20 hover:ring-frost/50"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Delete account" id="acc-delete">
        {!danger ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">Deletes your card, posts, GP&apos;s, replies and score for good. This can&apos;t be undone.</p>
            <button type="button" onClick={() => setDanger(true)} className="rounded-full px-5 py-2 text-sm font-bold text-pink ring-1 ring-pink/50 hover:bg-pink/10">
              Delete my account
            </button>
          </div>
        ) : (
          <form action={delAction} className="space-y-3">
            <p className="text-sm text-frost/90">
              Type your G TOKEN <span className="font-mono text-frost">{username}</span> to confirm. Everything is deleted right away.
            </p>
            <input name="token" required autoComplete="off" aria-label="Type your G TOKEN to confirm" placeholder={username} className="field-line w-full" />
            <Note s={delState} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setDanger(false)} className="btn-ghost flex-1">Cancel</button>
              <button disabled={delPending} className="flex-1 rounded-full bg-pink px-4 font-bold text-void hover:bg-pink/90 disabled:opacity-50">
                {delPending ? "Deleting…" : "Delete forever"}
              </button>
            </div>
          </form>
        )}
      </Block>
    </div>
  );
}
