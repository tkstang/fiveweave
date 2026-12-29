import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { testId } from '../test/test-ids.ts';
import { nativeSpace, nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { Button } from './Button.tsx';
import { Screen } from './Screen.tsx';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function InfoScreen({
  screen,
  title,
  onBack = goBack,
  children,
}: {
  screen: 'credits';
  title: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Screen
      header={
        <View style={styles.header}>
          <Button
            variant="secondary"
            onPress={onBack}
            testID={testId(screen, 'back')}
          >
            Back
          </Button>
        </View>
      }
      scroll
      testID={testId(screen, 'screen')}
    >
      <Text
        accessibilityRole="header"
        style={[nativeTypography.title, { color: colors.text }]}
      >
        {title}
      </Text>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: nativeSpace.lg,
    paddingVertical: nativeSpace.sm,
  },
});
