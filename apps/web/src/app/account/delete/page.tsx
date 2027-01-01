'use client';

import { deletionConsequences, deletionError } from '@sequence/client-state';
import * as stylex from '@stylexjs/stylex';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import { Button, buttonProps } from '@/components/button.tsx';
import { Card } from '@/components/card.tsx';
import { authClient } from '@/lib/auth-client.ts';
import { useRequireSession } from '@/lib/use-session.ts';
import {
  color,
  fontSize,
  fontWeight,
  radius,
  space,
} from '@/styles/tokens.stylex.ts';

const styles = stylex.create({
  main: {
    maxWidth: '32rem',
    marginInline: 'auto',
    padding: space.lg,
    paddingBlockStart: space.xxxl,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: space.lg,
    fontSize: fontSize.sm,
    lineHeight: 1.5,
  },
  heading: { margin: 0, fontSize: fontSize.xl, lineHeight: 1.25 },
  copy: { margin: 0, color: color.textMuted, overflowWrap: 'anywhere' },
  label: {
    display: 'flex',
    flexDirection: 'column',
    gap: space.xs,
    fontWeight: fontWeight.semibold,
  },
  field: {
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.md,
    outlineColor: color.focusRing,
  },
  error: { margin: 0, color: color.danger },
  actions: { display: 'flex', flexWrap: 'wrap', gap: space.sm },
});

export default function DeleteAccountPage() {
  const { user } = useRequireSession();
  const [password, setPassword] = useState('');
  const [requiresPassword, setRequiresPassword] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    void authClient
      .listAccounts()
      .then(({ data }) => {
        if (data?.length)
          setRequiresPassword(data.some((a) => a.providerId === 'credential'));
      })
      .catch(() => setRequiresPassword(true));
  }, [userId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || (requiresPassword && !password)) return;
    setError('');
    setPending(true);
    try {
      const result = await authClient.$fetch<{ success: boolean }>(
        '/account/delete',
        {
          method: 'POST',
          body: {
            confirm: true,
            password: requiresPassword ? password : undefined,
          },
        },
      );
      if (result.data?.success) {
        // Drop the query cache, sockets and navigation state in one reload.
        window.location.replace('/login');
        return;
      }
      setError(deletionError(result.error ?? undefined));
    } catch {
      setError(deletionError());
    }
    setPending(false);
  }

  if (!user) return null;
  return (
    <main {...stylex.props(styles.main)}>
      <Card>
        <form onSubmit={submit} {...stylex.props(styles.form)}>
          <div>
            <h1 {...stylex.props(styles.heading)}>Delete your account?</h1>
            <p {...stylex.props(styles.copy)}>{user.email}</p>
          </div>
          {deletionConsequences.map((line) => (
            <p key={line} {...stylex.props(styles.copy)}>
              {line}
            </p>
          ))}
          <p {...stylex.props(styles.copy)}>
            Guest game access in this browser will also be cleared.
          </p>
          {requiresPassword && (
            <label {...stylex.props(styles.label)}>
              Current password
              <input
                {...stylex.props(styles.field)}
                required
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={pending}
              />
            </label>
          )}
          {error && (
            <p role="alert" {...stylex.props(styles.error)}>
              {error}
            </p>
          )}
          <div {...stylex.props(styles.actions)}>
            <Button
              type="submit"
              variant="danger"
              size="lg"
              disabled={pending || (requiresPassword && !password)}
            >
              {pending ? 'Deleting…' : 'Permanently delete account'}
            </Button>
            {!pending && (
              <Link
                href="/dashboard"
                {...buttonProps({ variant: 'secondary', size: 'lg' })}
              >
                Cancel
              </Link>
            )}
          </div>
        </form>
      </Card>
    </main>
  );
}
