import type { GameViewStatus } from '@sequence/client-state';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';

export interface TimerBadgeProps {
  nowMs?: number;
  status: GameViewStatus;
  timerSeconds: number | null;
  turnDeadlineAt?: string | null;
  turnRemainingMs?: number | null;
}

export function formatRemaining(ms: number): string {
  const safeSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function TimerBadge({
  nowMs,
  status,
  timerSeconds,
  turnDeadlineAt,
  turnRemainingMs,
}: TimerBadgeProps) {
  const { colors } = useTheme();
  const [currentNowMs, setCurrentNowMs] = useState(() => nowMs ?? Date.now());
  const paused = status === 'frozen' || status === 'saved';

  useEffect(() => {
    setCurrentNowMs(nowMs ?? Date.now());
  }, [nowMs, turnDeadlineAt, turnRemainingMs]);

  useEffect(() => {
    if (timerSeconds === null || paused || nowMs !== undefined) return;

    const intervalId = setInterval(() => {
      setCurrentNowMs(Date.now());
    }, 1000);

    return () => {
      clearInterval(intervalId);
    };
  }, [nowMs, paused, timerSeconds, turnDeadlineAt]);

  if (timerSeconds === null) return null;

  const deadlineMs =
    turnDeadlineAt === null || turnDeadlineAt === undefined
      ? null
      : new Date(turnDeadlineAt).getTime();
  const remainingMs =
    paused && turnRemainingMs !== null && turnRemainingMs !== undefined
      ? turnRemainingMs
      : deadlineMs === null || Number.isNaN(deadlineMs)
        ? timerSeconds * 1000
        : deadlineMs - currentNowMs;

  return (
    <View
      accessibilityLabel={`${paused ? 'paused' : 'turn'} timer ${formatRemaining(
        remainingMs,
      )}`}
      accessible
      style={[
        styles.root,
        {
          backgroundColor: paused ? 'transparent' : colors.gold,
          borderColor: colors.gold,
        },
      ]}
      testID={testId('game', 'timer')}
    >
      {paused ? (
        <Text
          maxFontSizeMultiplier={1.3}
          style={[styles.text, { color: colors.gold }]}
          testID={testId('game', 'timer', 'label')}
        >
          Paused
        </Text>
      ) : null}
      <Text
        maxFontSizeMultiplier={1.3}
        style={[styles.text, { color: paused ? colors.gold : colors.feltDark }]}
        testID={testId('game', 'timer', 'value')}
      >
        {formatRemaining(remainingMs)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 7,
  },
  text: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    lineHeight: 16,
  },
});
