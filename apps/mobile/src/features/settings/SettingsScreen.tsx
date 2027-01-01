import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { logout } from '../../auth/logout.ts';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { InfoLinks } from '../../components/InfoLinks.tsx';
import { PageHeader } from '../../components/PageHeader.tsx';
import { Screen } from '../../components/Screen.tsx';
import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { nativeRadius, nativeTypography } from '../../theme/native-tokens.ts';
import { useTheme, type ThemeMode } from '../../theme/use-theme.ts';
import { getAppVersion } from './app-version.ts';
import { DeleteAccountScreen } from './DeleteAccountScreen.tsx';

const THEME_OPTIONS: Array<{ mode: ThemeMode; label: string }> = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
];

export function SettingsScreen({
  name,
  email,
}: {
  name?: string;
  email?: string;
}) {
  const theme = useTheme();
  const colors = theme.colors;
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);

  if (confirmingDeletion)
    return (
      <DeleteAccountScreen onCancel={() => setConfirmingDeletion(false)} />
    );

  return (
    <Screen
      header={
        <PageHeader title="Settings" testID={testId('settings', 'header')} />
      }
      scroll
      testID={testId('settings', 'screen')}
    >
      <Card testID={testId('settings', 'theme')}>
        <View style={styles.cardStack}>
          <View style={styles.copyStack}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Theme
            </Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              Choose how Fiveweave appears on this device.
            </Text>
          </View>
          <View
            accessibilityRole="tablist"
            style={[
              styles.segmented,
              { backgroundColor: colors.surfaceSunken },
            ]}
            testID={testId('settings', 'theme', 'tabs')}
          >
            {THEME_OPTIONS.map((option) => {
              const selected = theme.mode === option.mode;
              return (
                <Pressable
                  accessibilityLabel={`Use ${option.label.toLowerCase()} theme`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  key={option.mode}
                  onPress={() => theme.setMode(option.mode)}
                  style={({ pressed }) => [
                    styles.segment,
                    {
                      backgroundColor: selected ? colors.accent : 'transparent',
                    },
                    pressed ? styles.pressed : null,
                  ]}
                  testID={testId('settings', 'theme', option.mode)}
                >
                  <Text
                    style={[
                      styles.segmentLabel,
                      { color: selected ? colors.accentText : colors.text },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      <Card testID={testId('settings', 'board')}>
        <View style={styles.cardStack}>
          <View style={styles.faceRow}>
            <Text
              style={[
                styles.sectionTitle,
                styles.faceLabel,
                { color: colors.text },
              ]}
            >
              Large ranks and suits
            </Text>
            <Switch
              accessibilityLabel="Large ranks and suits"
              value={theme.largeBoardFaces}
              onValueChange={theme.setLargeBoardFaces}
              testID={testId('settings', 'board', 'large')}
            />
          </View>
          <Text style={[styles.body, { color: colors.textMuted }]}>
            Show just the rank and suit on the board. Your hand always shows
            full cards.
          </Text>
        </View>
      </Card>

      <Card testID={testId('settings', 'account')}>
        <View style={styles.cardStack}>
          <View style={styles.copyStack}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {name || 'Account'}
            </Text>
            <Text style={[styles.body, { color: colors.textMuted }]}>
              {email ||
                'Sign out on this device when you are finished playing.'}
            </Text>
          </View>
          <Button
            block
            onPress={() => void logout()}
            testID={testId('settings', 'logout')}
            variant="destructive"
          >
            Log out
          </Button>
          <Button
            block
            onPress={() => setConfirmingDeletion(true)}
            testID={testId('settings', 'delete')}
            variant="secondary"
          >
            Delete account
          </Button>
        </View>
      </Card>

      <InfoLinks screen="settings" />
      <Text
        style={[styles.version, { color: colors.textMuted }]}
        testID={testId('settings', 'version')}
      >
        Version {getAppVersion()}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  faceRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  faceLabel: { flex: 1 },
  body: {
    fontSize: 15,
    lineHeight: 21,
  },
  cardStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  copyStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  pressed: {
    opacity: 0.84,
  },
  sectionTitle: {
    ...nativeTypography.title,
  },
  segment: {
    alignItems: 'center',
    borderRadius: nativeRadius.md,
    flexGrow: 1,
    flexBasis: 80,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 10,
  },
  segmented: {
    borderRadius: nativeRadius.lg,
    flexWrap: 'wrap',
    display: 'flex',
    flexDirection: 'row',
    gap: 4,
    padding: 4,
  },
  segmentLabel: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
    textAlign: 'center',
  },
  version: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
