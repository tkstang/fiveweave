import { StyleSheet, View } from 'react-native';

import { logout, useLogoutStatus } from '../auth/logout.ts';
import { Button } from '../components/Button.tsx';
import { Screen } from '../components/Screen.tsx';
import { Text } from '../components/Text.tsx';
import { testId } from '../test/test-ids.ts';
import { useTheme } from '../theme/use-theme.ts';

export default function SigningOutScreen() {
  const { colors } = useTheme();
  const failed = useLogoutStatus() === 'failed';

  return (
    <Screen
      header={<Screen.Header eyebrow="Account" title="Log out" />}
      testID={testId('auth', 'signing-out')}
    >
      {failed ? (
        <View style={styles.stack}>
          <Text
            accessibilityRole="alert"
            style={[styles.body, { color: colors.danger }]}
          >
            Could not finish logging out. Try again.
          </Text>
          <Button
            onPress={() => void logout()}
            testID={testId('auth', 'signing-out', 'retry')}
          >
            Try again
          </Button>
        </View>
      ) : (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.body, { color: colors.textMuted }]}
        >
          Logging out…
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  stack: {
    gap: 16,
  },
});
