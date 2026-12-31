import type { Card } from '@sequence/game-logic';
import { StyleSheet, View } from 'react-native';

import { Button } from '../components/Button.tsx';
import { Text } from '../components/Text.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeDisplayFont, nativeRadius } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

export interface VisibleHandInput {
  fallbackHand: readonly Card[];
  local: boolean;
  localHands?: readonly (readonly Card[])[];
  seat: number;
  veiled: boolean;
}

export function visibleHandForSeat({
  fallbackHand,
  local,
  localHands,
  seat,
  veiled,
}: VisibleHandInput): readonly Card[] {
  if (veiled) return [];
  if (!local) return fallbackHand;
  return localHands?.[seat] ?? [];
}

export interface HandoffScreenProps {
  lastMoveLabel?: string;
  onReveal: () => void;
  playerName: string;
}

export function HandoffScreen({
  lastMoveLabel,
  onReveal,
  playerName,
}: HandoffScreenProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityLabel={`Pass to ${playerName}`}
      style={styles.root}
      testID={testId('handoff', 'screen')}
    >
      <View
        style={[
          styles.surface,
          { backgroundColor: colors.feltDark, borderColor: colors.gold },
        ]}
      >
        {lastMoveLabel ? (
          <Text style={[styles.lastMove, { color: colors.feltMuted }]}>
            {lastMoveLabel}
          </Text>
        ) : null}
        <Text style={[styles.title, { color: colors.textOnDark }]}>
          Pass to {playerName}
        </Text>
        <Button
          block
          accessibilityLabel={`Show ${playerName}'s hand`}
          onPress={onReveal}
          testID={testId('handoff', 'confirm')}
          variant="gold"
        >
          Show hand
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'stretch',
    display: 'flex',
    minHeight: 420,
    justifyContent: 'center',
    width: '100%',
  },
  surface: {
    alignItems: 'center',
    borderRadius: nativeRadius.xl,
    borderWidth: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  lastMove: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 18,
    textAlign: 'center',
  },
  title: {
    fontFamily: nativeDisplayFont,
    fontSize: 24,
    lineHeight: 28,
    textAlign: 'center',
  },
});
