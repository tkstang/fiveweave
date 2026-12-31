import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { nativeSpace, nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

export function PageHeader({
  title,
  testID,
}: {
  title: string;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderBottomColor: colors.border },
      ]}
      testID={testID}
    >
      <Pressable
        accessibilityLabel="Back"
        accessibilityRole="button"
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        testID={`${testID}.back`}
      >
        <Text style={[nativeTypography.buttonLabel, { color: colors.accent }]}>
          ‹ Back
        </Text>
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.text }]}
      >
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: nativeSpace.sm,
    paddingHorizontal: nativeSpace.lg,
    paddingVertical: nativeSpace.sm,
  },
  back: {
    justifyContent: 'center',
    minHeight: 44,
    paddingRight: nativeSpace.sm,
  },
  pressed: { opacity: 0.6 },
  title: { ...nativeTypography.title, fontSize: 25, lineHeight: 32 },
});
