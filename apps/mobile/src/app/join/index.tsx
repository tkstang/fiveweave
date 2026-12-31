import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { Screen } from '../../components/Screen.tsx';
import { Text } from '../../components/Text.tsx';
import { TextField } from '../../components/TextField.tsx';
import { normalizeInviteCode } from '../../features/join/PreviewCard.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';

export default function JoinCodeEntryScreen() {
  const { colors } = useTheme();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const normalized = normalizeInviteCode(code);
    if (normalized.length === 0) {
      setError('Enter an invite code.');
      return;
    }
    setError(null);
    router.push(`/join/${encodeURIComponent(normalized)}` as Href);
  }

  return (
    <Screen
      header={
        <PageHeader
          title="Join game"
          testID={testId('join', 'entry', 'header')}
        />
      }
      testID={testId('join', 'entry', 'screen')}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <Card>
          <View style={styles.form}>
            <TextField
              label="Invite code"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={submit}
              onChangeText={setCode}
              placeholder="ABCD2345EF"
              size="lg"
              testID={testId('join', 'entry', 'code')}
              value={code}
            />
            {error ? (
              <Text
                accessibilityRole="alert"
                style={[styles.error, { color: colors.danger }]}
                testID={testId('join', 'entry', 'error')}
              >
                {error}
              </Text>
            ) : null}
            <Button
              block
              onPress={submit}
              size="lg"
              testID={testId('join', 'entry', 'submit')}
            >
              Preview game
            </Button>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  error: {
    fontSize: 14,
    lineHeight: 20,
  },
});
