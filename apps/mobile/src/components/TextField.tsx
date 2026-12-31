import type { Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { KeyboardTypeOptions, TextInputProps } from 'react-native';

import {
  nativeChromeSize,
  nativeRadius,
  nativeSpace,
  nativeTypography,
} from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { Text } from './Text.tsx';

export type TextFieldSize = 'sm' | 'md' | 'lg';

export interface TextFieldProps {
  ref?: Ref<TextInput>;
  label?: string;
  returnKeyType?: TextInputProps['returnKeyType'];
  submitBehavior?: TextInputProps['submitBehavior'];
  onFocus?: TextInputProps['onFocus'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  secureTextEntry?: boolean;
  size?: TextFieldSize;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  keyboardType?: KeyboardTypeOptions;
  textContentType?: TextInputProps['textContentType'];
  onChangeText?: (value: string) => void;
}

export function TextField({
  accessibilityLabel,
  autoCapitalize,
  autoCorrect,
  defaultValue,
  disabled = false,
  keyboardType,
  label,
  onFocus,
  onSubmitEditing,
  ref,
  returnKeyType,
  submitBehavior,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  size = 'md',
  testID,
  textContentType,
  value,
}: TextFieldProps) {
  const { colors } = useTheme();

  const input = (
    <TextInput
      ref={ref}
      accessibilityLabel={accessibilityLabel ?? label}
      onFocus={onFocus}
      onSubmitEditing={disabled ? undefined : onSubmitEditing}
      returnKeyType={returnKeyType}
      submitBehavior={submitBehavior}
      accessibilityState={{ disabled }}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCorrect}
      defaultValue={defaultValue}
      editable={!disabled}
      keyboardType={keyboardType}
      onChangeText={disabled ? undefined : onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.textFaint}
      secureTextEntry={secureTextEntry}
      style={[
        styles.root,
        styles[size],
        {
          backgroundColor: disabled
            ? colors.surfaceSunken
            : colors.surfaceRaised,
          borderColor: colors.borderStrong,
          color: disabled ? colors.textMuted : colors.text,
        },
        disabled ? styles.disabled : null,
      ]}
      testID={testID}
      textContentType={textContentType}
      value={value}
    />
  );

  if (!label) return input;
  return (
    <View style={styles.field}>
      <Text
        accessible={false}
        style={[nativeTypography.badgeLarge, { color: colors.text }]}
      >
        {label}
      </Text>
      {input}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: nativeSpace.xs },
  root: {
    borderRadius: nativeRadius.md,
    borderStyle: 'solid',
    borderWidth: 1,
    ...nativeTypography.textInput,
    textAlignVertical: 'center',
  },
  sm: {
    minHeight: nativeChromeSize.control.sm,
    paddingHorizontal: nativeSpace.md,
    paddingVertical: nativeSpace.sm,
  },
  md: {
    minHeight: nativeChromeSize.control.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  lg: {
    minHeight: nativeChromeSize.control.lg,
    paddingHorizontal: nativeSpace.lg,
    paddingVertical: nativeSpace.md,
  },
  disabled: {
    opacity: 0.65,
  },
});
