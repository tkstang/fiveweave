import { deletionConsequences, deletionError } from '@sequence/client-state';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View } from 'react-native';

import { setActiveGameCookieGameId } from '../../api/cookies.ts';
import { closeAuthedWebSocketsForCredentialChange } from '../../api/ws.ts';
import { authClient } from '../../auth/client.ts';
import {
  beginAccountDeletion,
  cancelAccountDeletion,
  logout,
} from '../../auth/logout.ts';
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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const user = authClient.$store.atoms.session?.get().data?.user;

  // Keep both choices visible above the iOS password accessory bar.
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      scroll.current?.scrollToEnd({ animated: true });
    });
    return () => shown.remove();
  }, []);

  const discovery = useQuery({
    queryKey: ['delete-account-method', user?.id],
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

  async function confirm() {
    if (disabled) return;
    if (!beginAccountDeletion()) return;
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
        cancelAccountDeletion();
        setError(deletionError(result.error ?? undefined));
        setPending(false);
        return;
      }
    } catch {
      cancelAccountDeletion();
      setError(deletionError());
      setPending(false);
      return;
    }

    setActiveGameCookieGameId(undefined);
    closeAuthedWebSocketsForCredentialChange();
    queries.clear();
    // Login reads the guest list on focus. Keep it blocked through cleanup
    // and still finish sign-out if device storage fails.
    let cleanupFailed = false;
    try {
      await clearGuestAccess();
    } catch {
      cleanupFailed = true;
    }
    await logout('after-deletion');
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
            <Text style={[styles.label, { color: colors.text }]}>
              {user?.email}
            </Text>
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
            {discovery.isPending && (
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.body, { color: colors.textMuted }]}
              >
                Checking sign-in method…
              </Text>
            )}
            {discovery.isError && (
              <>
                <Text
                  accessibilityRole="alert"
                  style={[styles.body, { color: colors.danger }]}
                >
                  Could not check your sign-in method.
                </Text>
                <Button
                  variant="secondary"
                  onPress={() => void discovery.refetch()}
                  testID={testId('settings', 'retryDiscovery')}
                >
                  Try again
                </Button>
              </>
            )}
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
              disabled={disabled}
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
