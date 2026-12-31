import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AccountForm } from '../../auth/AccountForm.tsx';
import { signIn } from '../../auth/client.ts';
import { listGuestGames, type GuestGameEntry } from '../../auth/guest-store.ts';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { InfoLinks } from '../../components/InfoLinks.tsx';
import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';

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

  return 'Unable to sign in. Try again.';
}

export default function LoginScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guestGames, setGuestGames] = useState<GuestGameEntry[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void listGuestGames().then((entries) => {
      if (isMounted) {
        setGuestGames(entries);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  async function submit() {
    const nextEmail = email.trim();

    if (!isValidEmail(nextEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    if (password.length === 0) {
      setError('Enter your password.');
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const result = await signIn.email({
        email: nextEmail,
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
      screen="login"
      email={email}
      onEmailChange={setEmail}
      password={password}
      onPasswordChange={setPassword}
      error={error}
      isSubmitting={isSubmitting}
      onSubmit={submit}
    >
      {guestGames.length > 0 ? (
        <View style={styles.guestCard}>
          <Card
            variant="surface"
            testID={testId('auth', 'guest', 'continueList')}
          >
            <View style={styles.guestList}>
              <Text style={[styles.guestTitle, { color: colors.text }]}>
                Continue as guest
              </Text>
              {guestGames.map((game) => (
                <View key={game.gameId} style={styles.guestRow}>
                  <View style={styles.guestCopy}>
                    <Text style={[styles.guestName, { color: colors.text }]}>
                      {game.guestName}
                    </Text>
                    <Text
                      style={[styles.guestMeta, { color: colors.textMuted }]}
                    >
                      {game.inviteCode}
                    </Text>
                  </View>
                  <Button
                    onPress={() => {
                      router.push(
                        `/game/${encodeURIComponent(game.gameId)}` as Href,
                      );
                    }}
                    testID={testId('auth', 'guest', 'continue', game.gameId)}
                    variant="secondary"
                  >
                    Continue
                  </Button>
                </View>
              ))}
            </View>
          </Card>
        </View>
      ) : null}
      <InfoLinks screen="auth" />
    </AccountForm>
  );
}

const styles = StyleSheet.create({
  guestCard: { marginTop: 16 },
  guestCopy: {
    flex: 1,
    gap: 2,
  },
  guestList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  guestMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  guestName: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  guestRow: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  guestTitle: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
});
