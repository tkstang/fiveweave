import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { testId } from '../test/test-ids.ts';
import { nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

export function InfoLinks({ screen }: { screen: 'auth' | 'settings' }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text
        accessibilityRole="link"
        onPress={() => router.push('/credits')}
        style={[styles.link, { color: colors.accentHover }]}
        testID={testId(screen, 'credits')}
      >
        Credits
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    columnGap: 24,
  },
  link: {
    ...nativeTypography.buttonLabel,
    paddingVertical: 12,
    textDecorationLine: 'underline',
  },
});
