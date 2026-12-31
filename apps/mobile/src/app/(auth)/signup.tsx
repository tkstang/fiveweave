import { router } from 'expo-router';
import { useState } from 'react';

import { AccountForm } from '../../auth/AccountForm.tsx';
import { signUp } from '../../auth/client.ts';

function isValidEmail(value: string): boolean {
  return /\S+@\S+\.\S+/.test(value);
}

function getAuthErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message;
  }

  return 'Unable to create your account. Try again.';
}

export default function SignupScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit() {
    const nextName = name.trim();
    const nextEmail = email.trim();

    if (
      nextName.length === 0 ||
      !isValidEmail(nextEmail) ||
      password.length === 0
    ) {
      setError('Enter your name, email, and a password.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signUp.email({
        email: nextEmail,
        name: nextName,
        password,
      });

      if (result.error) {
        setError(getAuthErrorMessage(result.error));
        return;
      }

      router.replace('/');
    } catch (caught) {
      setError(getAuthErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AccountForm
      screen="signup"
      email={email}
      onEmailChange={setEmail}
      password={password}
      onPasswordChange={setPassword}
      error={error}
      isSubmitting={isSubmitting}
      onSubmit={submit}
      name={name}
      onNameChange={setName}
    />
  );
}
