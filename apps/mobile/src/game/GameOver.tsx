import {
  describePosition,
  type SnapshotPlayer,
  type SnapshotSequence,
} from '@sequence/client-state';
import type { Team } from '@sequence/game-logic';
import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '../components/Button.tsx';
import { Text } from '../components/Text.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeRadius, nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';
import { TeamChip } from './GameBoard/TeamChip.tsx';
import { LineCards } from './LineCards.tsx';
import { TEAM_META } from './LobbyTeams.tsx';

// Only the five decorative chips animate. Reanimated respects Reduce Motion
// by default, and the result, announcements and controls are immediate.
const winningChips = [0, 1, 2, 3, 4].map((index) =>
  FadeIn.duration(180).delay(index * 55),
);

export interface GameOverProps {
  concededTeam?: Team | null;
  endReason?: string | null;
  errorMessage?: string | null;
  exitLabel?: string;
  isRematching?: boolean;
  sharedDevice?: boolean;
  mySeat: number;
  myTeam?: Team | null;
  onExit: () => void;
  onRematch: () => void;
  players: readonly SnapshotPlayer[];
  sequences: readonly SnapshotSequence[];
  winnerTeam?: Team | null;
}

function resultTitle(winnerTeam?: Team | null, endReason?: string | null) {
  if (endReason === 'concede') return 'Game conceded';
  if (winnerTeam) return `${TEAM_META[winnerTeam].label} wins`;
  return 'Game over';
}

function reasonLabel(endReason?: string | null): string | null {
  if (endReason === 'expired') return 'Timer expired.';
  if (endReason === 'win') return 'Won by completing a line of five.';
  return null;
}

function personalOutcome({
  concededTeam,
  myTeam,
  winnerTeam,
}: {
  concededTeam?: Team | null;
  myTeam?: Team | null;
  winnerTeam?: Team | null;
}): string {
  if (winnerTeam && myTeam) {
    return winnerTeam === myTeam ? 'Your team won.' : 'Your team lost.';
  }
  if (concededTeam && myTeam && concededTeam === myTeam) {
    return 'Your team lost.';
  }
  return 'No winner was recorded.';
}

function playerNamesForTeam(
  players: readonly SnapshotPlayer[],
  team?: Team | null,
): string | null {
  if (!team) return null;
  const names = players
    .filter((player) => player.team === team)
    .map((player) => player.name);
  return names.length > 0 ? names.join(', ') : null;
}

export function GameOver({
  concededTeam = null,
  endReason = null,
  errorMessage = null,
  exitLabel = 'Dashboard',
  isRematching = false,
  sharedDevice = false,
  mySeat,
  myTeam = null,
  onExit,
  onRematch,
  players,
  sequences,
  winnerTeam = null,
}: GameOverProps) {
  const { colors } = useTheme();
  const winnerNames = playerNamesForTeam(players, winnerTeam);
  const winningSequences = winnerTeam
    ? sequences.filter((sequence) => sequence.team === winnerTeam)
    : [];
  const title = resultTitle(winnerTeam, endReason);
  // The seat from the last snapshot can differ from whoever holds the phone.
  const seatLabel = sharedDevice
    ? null
    : players.find((player) => player.seat === mySeat)?.name;
  const announcement =
    endReason === 'concede'
      ? concededTeam
        ? `${TEAM_META[concededTeam].label} conceded.`
        : title
      : winnerNames
        ? `${title}. ${winnerNames}`
        : title;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);
  const detail = reasonLabel(endReason);
  const winningChipTeam =
    winnerTeam &&
    (endReason === 'win' || (endReason === null && winningSequences.length > 0))
      ? winnerTeam
      : null;

  return (
    <View
      accessibilityLabel="Final game result"
      style={[
        styles.root,
        { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
      ]}
      testID={testId('game', 'over')}
    >
      <View style={[styles.header, { backgroundColor: colors.feltDark }]}>
        <Text style={[styles.eyebrow, { color: colors.feltMuted }]}>Final</Text>
        {winningChipTeam ? (
          <View style={styles.line} accessibilityElementsHidden>
            {winningChips.map((entering, index) => (
              <Animated.View key={index} entering={entering}>
                <TeamChip team={winningChipTeam} size={26} locked />
              </Animated.View>
            ))}
          </View>
        ) : null}
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: colors.textOnDark }]}
        >
          {title}
        </Text>
        {winnerNames && endReason === 'concede' ? (
          <Text
            accessible={false}
            style={[styles.eyebrow, { color: colors.feltMuted }]}
          >
            Winners
          </Text>
        ) : null}
        {winnerNames ? (
          <Text
            accessibilityLabel={`Winners: ${winnerNames}`}
            style={[styles.names, { color: colors.textOnDark }]}
          >
            {winnerNames}
          </Text>
        ) : null}
        {sharedDevice ? null : (
          <Text style={[styles.outcome, { color: colors.gold }]}>
            {personalOutcome({ concededTeam, myTeam, winnerTeam })}
          </Text>
        )}
        {detail ? (
          <Text style={[styles.meta, { color: colors.feltMuted }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      <View style={styles.details}>
        {seatLabel ? (
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            Seat {mySeat + 1}: {seatLabel}
          </Text>
        ) : null}
        {endReason === 'concede' && concededTeam ? (
          <Text style={[styles.conceded, { color: colors.danger }]}>
            {TEAM_META[concededTeam].label} conceded
          </Text>
        ) : null}

        {winningSequences.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              Winning lines
            </Text>
            {winningSequences.map((sequence, index) => (
              <View
                key={sequence.id}
                accessible
                accessibilityLabel={`Line ${index + 1}, ${sequence.cells.map(describePosition).join(', ')}`}
                style={[
                  styles.sequence,
                  { backgroundColor: colors.surfaceSunken },
                ]}
                testID={testId('game', 'over', 'sequence', sequence.id)}
              >
                <Text style={[styles.sequenceTitle, { color: colors.text }]}>
                  Line {index + 1}
                </Text>
                <LineCards cells={sequence.cells} />
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button
            block
            size="lg"
            disabled={isRematching}
            onPress={onRematch}
            testID={testId('game', 'over', 'rematch')}
          >
            Rematch
          </Button>
          <Button
            block
            onPress={onExit}
            testID={testId('game', 'over', 'dashboard')}
            variant="secondary"
          >
            {exitLabel}
          </Button>
        </View>

        {errorMessage ? (
          <Text
            accessibilityRole="alert"
            style={[styles.error, { color: colors.danger }]}
            testID={testId('game', 'over', 'error')}
          >
            {errorMessage}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderRadius: nativeRadius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: { alignItems: 'center', gap: 6, padding: 20 },
  eyebrow: {
    ...nativeTypography.eyebrow,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  line: { flexDirection: 'row', gap: 6, marginVertical: 4 },
  title: {
    ...nativeTypography.title,
    fontSize: 34,
    lineHeight: 42,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  names: { ...nativeTypography.body, textAlign: 'center' },
  outcome: { ...nativeTypography.buttonLabel, textAlign: 'center' },
  meta: { ...nativeTypography.bodyCompact, textAlign: 'center' },
  details: { padding: 16, gap: 16 },
  section: { gap: 8 },
  sectionLabel: {
    ...nativeTypography.eyebrow,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  sequence: {
    alignItems: 'center',
    borderRadius: nativeRadius.md,
    padding: 12,
    gap: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  sequenceTitle: {
    ...nativeTypography.badgeLarge,
    fontVariant: ['tabular-nums'],
  },
  actions: { gap: 8 },
  conceded: { ...nativeTypography.badgeLarge, textAlign: 'center' },
  error: nativeTypography.badgeLarge,
});
