import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../components/Button.tsx';
import { CardFan } from '../components/CardFan.tsx';
import { Felt, useFeltStatusBar } from '../components/Felt.tsx';
import { Text } from '../components/Text.tsx';
import { TextField } from '../components/TextField.tsx';
import { testId } from '../test/test-ids.ts';
import {
  nativeRadius,
  nativeShadow,
  nativeSpace,
  nativeTypography,
} from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

type AccountFormProps = {
  email: string;
  onEmailChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  error: string | null;
  isSubmitting: boolean;
  onSubmit: () => void;
  children?: ReactNode;
} & (
  | { screen: 'login' }
  | { screen: 'signup'; name: string; onNameChange: (value: string) => void }
);

export function AccountForm(props: AccountFormProps) {
  const { screen, error, isSubmitting } = props;
  const { colors } = useTheme();
  const email = useRef<TextInput>(null);
  const password = useRef<TextInput>(null);
  const scroll = useRef<ScrollView>(null);
  const submitAction = useRef<View>(null);
  const login = screen === 'login';
  useFeltStatusBar();

  // iOS reveals the input, but the Passwords bar can still cover the action.
  // Target the button itself so extra guest rows and larger text don't change the offset.
  function revealSubmit() {
    if (!Keyboard.isVisible()) return;
    scroll.current?.getNativeScrollRef()?.measureInWindow((_, top) => {
      if (!submitAction.current) return;
      scroll.current?.scrollResponderScrollNativeHandleToKeyboard(
        submitAction.current,
        top + nativeSpace.lg,
        true,
      );
    });
  }

  const hasPassword = props.password.length > 0;
  useEffect(() => {
    // AutoFill can populate both fields without moving focus to the password.
    if (hasPassword && email.current?.isFocused()) revealSubmit();
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      if (
        password.current?.isFocused() ||
        (hasPassword && email.current?.isFocused())
      ) {
        revealSubmit();
      }
    });
    return () => shown.remove();
  }, [hasPassword]);

  function submit() {
    if (isSubmitting) return;
    Keyboard.dismiss();
    props.onSubmit();
  }

  return (
    <SafeAreaView
      style={[styles.page, { backgroundColor: colors.feltDark }]}
      testID={testId('auth', screen)}
    >
      <Felt />
      <ScrollView
        ref={scroll}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        testID={testId('auth', screen, 'scroll')}
      >
        <View style={styles.column} testID={testId('auth', screen, 'content')}>
          <CardFan />
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            testID={testId('auth', screen, 'card')}
          >
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
              testID={testId('auth', screen, 'header')}
            >
              {login ? 'Welcome back' : 'Create account'}
            </Text>
            {props.screen === 'signup' ? (
              <TextField
                label="Name"
                autoCapitalize="words"
                autoCorrect={false}
                textContentType="name"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => email.current?.focus()}
                onChangeText={props.onNameChange}
                value={props.name}
                testID={testId('auth', screen, 'name')}
              />
            ) : null}
            <TextField
              ref={email}
              label="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType={login ? 'username' : 'emailAddress'}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => password.current?.focus()}
              onChangeText={props.onEmailChange}
              value={props.email}
              testID={testId('auth', screen, 'email')}
            />
            <TextField
              ref={password}
              label="Password"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              textContentType={login ? 'password' : 'newPassword'}
              onFocus={revealSubmit}
              returnKeyType="go"
              onSubmitEditing={submit}
              onChangeText={props.onPasswordChange}
              value={props.password}
              testID={testId('auth', screen, 'password')}
            />
            {error === null ? null : (
              <Text
                accessibilityRole="alert"
                style={[nativeTypography.badgeLarge, { color: colors.danger }]}
                testID={testId('auth', screen, 'error')}
              >
                {error}
              </Text>
            )}
            <View style={styles.actions}>
              <View ref={submitAction} collapsable={false}>
                <Button
                  block
                  size="lg"
                  disabled={isSubmitting}
                  onPress={submit}
                  testID={testId('auth', screen, 'submit')}
                >
                  {login ? 'Log in' : 'Create account'}
                </Button>
              </View>
              <Pressable
                accessibilityRole="link"
                disabled={isSubmitting}
                onPress={() => router.push(login ? './signup' : './login')}
                style={({ pressed }) => [
                  styles.link,
                  (pressed || isSubmitting) && styles.dimmed,
                ]}
                testID={testId('auth', screen, login ? 'signup' : 'login')}
              >
                <Text style={[styles.prompt, { color: colors.textMuted }]}>
                  {login ? 'New here? ' : 'Already have an account? '}
                  <Text
                    style={[
                      nativeTypography.badgeLarge,
                      { color: colors.accent },
                    ]}
                  >
                    {login ? 'Create an account' : 'Log in'}
                  </Text>
                </Text>
              </Pressable>
            </View>
          </View>
          {props.children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: nativeSpace.lg,
  },
  column: { alignSelf: 'center', width: '100%', maxWidth: 440 },
  card: {
    ...nativeShadow.raised,
    borderRadius: nativeRadius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    gap: nativeSpace.lg,
    padding: nativeSpace.xl,
    paddingBottom: nativeSpace.sm,
  },
  title: {
    ...nativeTypography.title,
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: -0.9,
  },
  actions: { gap: nativeSpace.xs },
  link: { minHeight: 44, justifyContent: 'center' },
  prompt: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  dimmed: { opacity: 0.6 },
});
