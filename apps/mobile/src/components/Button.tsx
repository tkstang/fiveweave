import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import {
  nativeChromeSize,
  nativeRadius,
  nativeSpace,
  nativeTypography,
} from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { Text } from './Text.tsx';

/** `gold` and `felt` are for actions placed on a felt surface. */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'destructive'
  | 'gold'
  | 'felt';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Stretch across the parent instead of hugging the label. */
  block?: boolean;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  onPress?: () => void;
}

export function Button({
  accessibilityLabel,
  block = false,
  children,
  disabled = false,
  onPress,
  size = 'md',
  testID,
  variant = 'primary',
}: ButtonProps) {
  const theme = useTheme();
  const colors = theme.colors;
  const { border, fill, label } = {
    primary: {
      border: colors.accent,
      fill: colors.accent,
      label: colors.accentText,
    },
    secondary: {
      border: colors.borderStrong,
      fill: colors.surfaceRaised,
      label: colors.text,
    },
    destructive: {
      border: colors.danger,
      fill: colors.danger,
      label: colors.dangerText,
    },
    gold: { border: colors.gold, fill: colors.gold, label: colors.feltDark },
    felt: {
      border: colors.feltMuted,
      fill: 'transparent',
      label: colors.textOnDark,
    },
  }[variant];

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.root,
        styles[size],
        block ? styles.block : null,
        { backgroundColor: fill, borderColor: border },
        pressed && !disabled
          ? variant === 'primary'
            ? {
                backgroundColor: colors.accentHover,
                borderColor: colors.accentHover,
              }
            : styles.pressed
          : null,
        disabled ? styles.disabled : null,
      ]}
      testID={testID}
    >
      <Text style={[styles.label, { color: label }]}>{children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: nativeRadius.lg,
    borderStyle: 'solid',
    borderWidth: 1,
    display: 'flex',
    justifyContent: 'center',
  },
  block: {
    alignSelf: 'stretch',
  },
  sm: {
    minHeight: nativeChromeSize.control.sm,
    paddingHorizontal: nativeSpace.md,
    paddingVertical: nativeSpace.sm,
  },
  md: {
    minHeight: nativeChromeSize.control.md,
    paddingHorizontal: nativeSpace.lg,
    paddingVertical: 10,
  },
  lg: {
    minHeight: nativeChromeSize.control.lg,
    paddingHorizontal: nativeSpace.xl,
    paddingVertical: nativeSpace.md,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    ...nativeTypography.buttonLabel,
    textAlign: 'center',
  },
});
