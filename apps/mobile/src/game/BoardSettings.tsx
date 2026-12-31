import { palette } from '@sequence/design-tokens';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../components/Button.tsx';
import { Text } from '../components/Text.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { CardFace } from './cards/CardFace.tsx';
import { GameIcon } from './GameIcon.tsx';

const SAMPLE = { rank: '7', suit: 'H' } as const;

/** The gear on the game table: how cards look on this device's board. */
export function BoardSettings() {
  const { colors, largeBoardFaces, setLargeBoardFaces } = useTheme();
  const [open, setOpen] = useState(false);

  const option = (large: boolean, label: string) => {
    const checked = largeBoardFaces === large;
    return (
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="radio"
        accessibilityState={{ checked }}
        onPress={() => setLargeBoardFaces(large)}
        style={[styles.option, { borderTopColor: colors.border }]}
        testID={testId('board', 'faces', large ? 'large' : 'full')}
      >
        <View style={styles.sample}>
          {large ? (
            <Text allowFontScaling={false} style={styles.sampleText}>
              {'7\n\u2665\uFE0E'}
            </Text>
          ) : (
            <CardFace card={SAMPLE} size={30} />
          )}
        </View>
        <Text style={[styles.optionLabel, { color: colors.text }]}>
          {label}
        </Text>
        {checked ? (
          <GameIcon color={colors.accent} name="check" size={24} />
        ) : null}
      </Pressable>
    );
  };

  return (
    <>
      <Pressable
        accessibilityLabel="Board settings"
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
        testID={testId('board', 'faces')}
      >
        <GameIcon color="#ffedc3" name="settings" size={24} />
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <View accessibilityViewIsModal style={styles.overlay}>
          <Pressable
            accessible={false}
            onPress={() => setOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView
            edges={['bottom']}
            style={[styles.sheet, { backgroundColor: colors.surfaceRaised }]}
          >
            <Text
              accessibilityRole="header"
              style={[nativeTypography.title, { color: colors.text }]}
            >
              Board faces
            </Text>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              Choose how cards look on your board. Your hand always shows full
              cards.
            </Text>
            <View accessibilityRole="radiogroup">
              {option(false, 'Full cards')}
              {option(true, 'Large ranks & suits')}
            </View>
            <Button
              block
              onPress={() => setOpen(false)}
              testID={testId('board', 'faces', 'done')}
            >
              Done
            </Button>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  gear: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    marginRight: -8,
    width: 44,
  },
  pressed: { opacity: 0.6 },
  overlay: {
    backgroundColor: 'rgba(4,30,22,0.66)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    gap: 10,
    paddingBottom: 16,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  hint: { fontSize: 15, lineHeight: 21 },
  option: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 60,
    paddingVertical: 8,
  },
  optionLabel: { flex: 1, fontSize: 16, fontWeight: '600', lineHeight: 21 },
  sample: {
    alignItems: 'center',
    backgroundColor: '#efe8d5',
    borderRadius: 3,
    height: 42,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 30,
  },
  sampleText: {
    color: palette.light.boardRed,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
    textAlign: 'center',
  },
});
