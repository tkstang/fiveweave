import type {
  GameViewStatus,
  SnapshotPlayer,
  SnapshotSequence,
} from '@sequence/client-state';
import type { Team } from '@sequence/game-logic';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '../components/Text.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeDisplayFont } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { BoardSettings } from './BoardSettings.tsx';
import { GameIcon } from './GameIcon.tsx';
import { TimerBadge } from './PlayerRail/TimerBadge.tsx';

const TEAM_NAME: Record<Team, string> = { 1: 'Blue', 2: 'Green', 3: 'Red' };

export interface GameHeaderProps {
  /**
   * A short event that stays through a turn, such as a locked line. It shares
   * the timer's row, so pass one line of text that can shrink to fit.
   */
  notice?: ReactNode;
  nowMs?: number;
  players: readonly SnapshotPlayer[];
  round: number;
  sequences?: readonly SnapshotSequence[];
  status: GameViewStatus;
  timerSeconds: number | null;
  turnDeadlineAt?: string | null;
  turnRemainingMs?: number | null;
}

/** The bar above the table: round, lines, timer and board settings. */
export function GameHeader({
  notice,
  nowMs,
  players,
  round,
  sequences = [],
  status,
  timerSeconds,
  turnDeadlineAt,
  turnRemainingMs,
}: GameHeaderProps) {
  const { colors } = useTheme();
  const totals = ([1, 2, 3] as const)
    .filter((team) => players.some((player) => player.team === team))
    .map((team) => ({
      name: TEAM_NAME[team],
      lines: sequences.filter((sequence) => sequence.team === team).length,
    }));

  return (
    <View
      style={[styles.root, { borderBottomColor: colors.feltLine }]}
      testID={testId('game', 'header')}
    >
      <View accessibilityRole="header" accessible style={styles.brand}>
        <GameIcon color={colors.gold} name="spade" size={23} />
        <Text
          allowFontScaling={false}
          style={[styles.title, { color: colors.textOnDark }]}
        >
          Fiveweave
        </Text>
      </View>
      <View style={styles.meta}>
        <Text
          accessibilityLabel={`Round ${round}. Lines: ${totals
            .map(({ lines, name }) => `${name} ${lines}`)
            .join(', ')}`}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
          style={[styles.score, { color: colors.gold }]}
          testID={testId('game', 'score')}
        >
          {`Round ${round} · Lines ${totals
            .map(({ lines }) => lines)
            .join(' – ')}`}
        </Text>
        {timerSeconds === null && !notice ? null : (
          <View
            style={[styles.event, notice ? styles.eventRow : null]}
            testID={testId('game', 'header', 'event')}
          >
            <TimerBadge
              nowMs={nowMs}
              status={status}
              timerSeconds={timerSeconds}
              turnDeadlineAt={turnDeadlineAt}
              turnRemainingMs={turnRemainingMs}
            />
            {notice}
          </View>
        )}
      </View>
      <BoardSettings />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 12,
    // Fixed, so a notice never changes the space the board was measured for.
    height: 45,
  },
  brand: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  title: {
    fontFamily: nativeDisplayFont,
    fontSize: 21,
    letterSpacing: -0.8,
    lineHeight: 26,
  },
  meta: {
    alignItems: 'center',
    columnGap: 8,
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    minWidth: 0,
    rowGap: 1,
  },
  event: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    maxWidth: '100%',
  },
  eventRow: { width: '100%' },
  score: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    letterSpacing: 0.8,
    lineHeight: 15,
    textTransform: 'uppercase',
  },
});
