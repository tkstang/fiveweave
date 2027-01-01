import { deletionConsequences, deletionError } from '@sequence/client-state';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View } from 'react-native';

import { setActiveGameCookieGameId } from '../../api/cookies.ts';
import { closeAuthedWebSocketsForCredentialChange } from '../../api/ws.ts';
import { authClient } from '../../auth/client.ts';
import { logout } from '../../auth/logout.ts';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { Screen } from '../../components/Screen.tsx';
import { Text } from '../../components/Text.tsx';
import { TextField } from '../../components/TextField.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';
import { clearGuestAccess } from '../join/guest-access.ts';

export function DeleteAccountScreen({ onCancel }: { onCancel: () => void }) {
  const { colors } = useTheme();
  const queries = useQueryClient();
  const scroll = useRef<ScrollView>(null);
  const [password, setPassword] = useState('');
  const [requiresPassword, setRequiresPassword] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const email = authClient.$store.atoms.session?.get().data?.user.email;

  // Keep both choices visible above the iOS password accessory bar.
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      scroll.current?.scrollToEnd({ animated: true });
    });
    return () => shown.remove();
  }, []);

  useEffect(() => {
    void authClient
      .listAccounts()
      .then(({ data }) => {
        if (data?.length)
          setRequiresPassword(data.some((a) => a.providerId === 'credential'));
      })
      .catch(() => setRequiresPassword(true));
  }, []);

  async function confirm() {
    if (pending || (requiresPassword && !password)) return;
    Keyboard.dismiss();
    setPending(true);
    setError('');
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
      if (!result.data?.success) {
        setError(deletionError(result.error ?? undefined));
        setPending(false);
        return;
      }
    } catch {
      setError(deletionError());
      setPending(false);
      return;
    }

    setActiveGameCookieGameId(undefined);
    closeAuthedWebSocketsForCredentialChange();
    queries.clear();
    // Sign-out can mount Login immediately. Finish clearing its list first,
    // but still sign out and warn if device storage failed.
    let cleanupFailed = false;
    try {
      await clearGuestAccess();
    } catch {
      cleanupFailed = true;
    }
    await logout();
    if (cleanupFailed) {
      Alert.alert(
        'Account deleted',
        'Some data on this device may remain. Check the app before sharing this device.',
      );
    }
  }

  return (
    <Screen
      header={
        <Screen.Header
          title="Delete account?"
          testID={testId('settings', 'deleteHeader')}
        />
      }
      testID={testId('settings', 'confirmDelete')}
    >
      <ScrollView
        ref={scroll}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        testID={testId('settings', 'confirmDelete', 'scroll')}
      >
        <Card>
          <View style={styles.stack}>
            <Text style={[styles.label, { color: colors.text }]}>{email}</Text>
            {deletionConsequences.map((line) => (
              <Text
                key={line}
                style={[styles.body, { color: colors.textMuted }]}
              >
                {line}
              </Text>
            ))}
            <Text style={[styles.body, { color: colors.textMuted }]}>
              Guest game history and access on this device will also be cleared.
            </Text>
            {requiresPassword && (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.text }]}>
                  Current password
                </Text>
                <TextField
                  accessibilityLabel="Current password"
                  returnKeyType="done"
                  secureTextEntry
                  textContentType="password"
                  autoCapitalize="none"
                  autoCorrect={false}
                  disabled={pending}
                  onChangeText={setPassword}
                  value={password}
                  testID={testId('settings', 'password')}
                />
              </View>
            )}
            {error ? (
              <Text
                accessibilityRole="alert"
                style={[styles.body, { color: colors.danger }]}
              >
                {error}
              </Text>
            ) : null}
            <Button
              disabled={pending || (requiresPassword && !password)}
              variant="destructive"
              onPress={confirm}
              testID={testId('settings', 'confirm')}
            >
              {pending ? 'Deleting…' : 'Permanently delete account'}
            </Button>
            <Button
              disabled={pending}
              variant="secondary"
              onPress={onCancel}
              testID={testId('settings', 'cancel')}
            >
              Cancel
            </Button>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  field: { gap: 6 },
  label: { fontSize: 16, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21 },
});
