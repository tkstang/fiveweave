import { Pressable, StyleSheet } from 'react-native';

import { Text } from '../components/Text.tsx';
import { useTheme } from '../theme/use-theme.ts';
import { GameIcon, type GameIconName } from './GameIcon.tsx';

export interface ToolButtonProps {
  accessibilityLabel?: string;
  children: string;
  disabled?: boolean;
  icon: GameIconName;
  onPress: () => void;
  testID: string;
}

/** A quiet icon and label for the row under the hand. */
export function ToolButton({
  accessibilityLabel,
  children,
  disabled = false,
  icon,
  onPress,
  testID,
}: ToolButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        pressed || disabled ? styles.quiet : null,
      ]}
      testID={testID}
    >
      <GameIcon color={colors.textOnDark} name={icon} size={19} />
      <Text style={[styles.label, { color: colors.textOnDark }]}>
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 6,
  },
  quiet: { opacity: 0.55 },
  label: { fontSize: 14, fontWeight: '600', lineHeight: 18 },
});
