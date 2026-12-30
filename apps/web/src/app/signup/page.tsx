'use client';

import * as stylex from '@stylexjs/stylex';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { CardFan } from '@/components/card-fan.tsx';
import { signUp } from '@/lib/auth-client.ts';
import { color, space } from '@/styles/tokens.stylex.ts';

import { AuthForm } from '../login/auth-form.tsx';

/**
 * Signup screen (p05-t03). Name + email + password via the Better Auth client;
 * on success the session is established and the player lands on the dashboard.
 */
const styles = stylex.create({
  main: {
    display: 'flex',
    minHeight: '100vh',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: space.lg,
    paddingBlock: space.xxl,
    backgroundColor: color.feltDark,
    backgroundImage: `radial-gradient(ellipse at 50% 30%, ${color.felt}, ${color.feltDark} 76%)`,
    color: color.textOnDark,
  },
});

export default function SignupPage() {
  const router = useRouter();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  return (
    <main {...stylex.props(styles.main)}>
      <CardFan size="compact" />
      <AuthForm
        mode="signup"
        submitError={submitError}
        isSubmitting={isSubmitting}
        onSubmit={async ({ name, email, password }) => {
          setSubmitError(null);
          setIsSubmitting(true);
          const { error } = await signUp.email({ name, email, password });
          setIsSubmitting(false);
          if (error) {
            setSubmitError(error.message ?? 'Could not create your account');
            return;
          }
          router.replace('/dashboard');
        }}
      />
    </main>
  );
}
