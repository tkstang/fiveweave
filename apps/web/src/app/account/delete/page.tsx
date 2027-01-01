'use client';

import { deletionConsequences, deletionError } from '@sequence/client-state';
import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Button, buttonProps } from '@/components/button.tsx';
import { Card } from '@/components/card.tsx';
import { authClient } from '@/lib/auth-client.ts';
import { useRequireSession } from '@/lib/use-session.ts';
import {
  color,
  fontFamily,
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
  heading: {
    margin: 0,
    fontFamily: fontFamily.display,
    fontWeight: fontWeight.regular,
    fontSize: fontSize.xl,
    lineHeight: 1.25,
  },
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
  return user ? <DeleteAccountForm key={user.id} user={user} /> : null;
}

function DeleteAccountForm({ user }: { user: { id: string; email: string } }) {
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const discovery = useQuery({
    queryKey: ['delete-account-method', user.id],
    queryFn: async () => {
      const { data } = await authClient.listAccounts();
      if (!data?.length) throw new Error('Account details unavailable');
      return data.some((account) => account.providerId === 'credential');
    },
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
  });
  const requiresPassword = discovery.data === true;
  const disabled =
    pending || !discovery.isSuccess || (requiresPassword && !password);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled) return;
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
          {discovery.isPending && (
            <output {...stylex.props(styles.copy)}>
              Checking sign-in method…
            </output>
          )}
          {discovery.isError && (
            <div>
              <p role="alert" {...stylex.props(styles.error)}>
                Could not check your sign-in method.
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void discovery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}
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
              disabled={disabled}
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
