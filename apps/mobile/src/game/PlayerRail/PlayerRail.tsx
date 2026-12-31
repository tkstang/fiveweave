import {
  describeCard,
  type GameViewStatus,
  type SnapshotPlayer,
} from '@sequence/client-state';
import type { Card } from '@sequence/game-logic';
import { StyleSheet, View } from 'react-native';

import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';
import { CardFace } from '../cards/CardFace.tsx';
import { TeamChip } from '../GameBoard/TeamChip.tsx';

export interface PlayerRailProps {
  currentSeat: number;
  lastPlayedCards?: Readonly<Record<number, Card>>;
  local?: boolean;
  mySeat?: number;
  players: readonly SnapshotPlayer[];
  status: GameViewStatus;
}

/** A card per player: chip, name, turn or seat, and the last card played. */
export function PlayerRail({
  currentSeat,
  lastPlayedCards = {},
  local = false,
  mySeat,
  players,
  status,
}: PlayerRailProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityLabel="Players"
      style={styles.root}
      testID={testId('game', 'rail')}
    >
      {players.map((player) => {
        const active = status !== 'finished' && player.seat === currentSeat;
        // Pass-and-play seats share this device, so neither is "yours".
        const mine = !local && player.seat === mySeat;
        const last = lastPlayedCards[player.seat];
        const playerTestId = testId('game', 'player', player.seat);
        const turn = mine ? 'Your turn' : 'Current turn';

        return (
          <View
            accessibilityLabel={[
              player.name,
              `seat ${player.seat + 1}`,
              `team ${player.team}`,
              player.connected ? 'connected' : 'offline',
              active ? turn.toLowerCase() : null,
              last ? `last played ${describeCard(last)}` : null,
            ]
              .filter(Boolean)
              .join(', ')}
            accessibilityState={{
              disabled: !player.connected,
              selected: active,
            }}
            accessible
            key={player.seat}
            style={[
              styles.player,
              { borderColor: colors.feltLine },
              active ? [styles.active, { borderColor: colors.gold }] : null,
            ]}
            testID={playerTestId}
          >
            <TeamChip
              size={28}
              team={player.team}
              testID={`${playerTestId}.team`}
            />
            <View style={styles.identity}>
              <Text
                maxFontSizeMultiplier={1.6}
                numberOfLines={1}
                style={[styles.name, { color: colors.textOnDark }]}
              >
                {player.name}
              </Text>
              <View style={styles.details}>
                {active ? (
                  <Text
                    maxFontSizeMultiplier={1.6}
                    style={[styles.detail, { color: colors.gold }]}
                    testID={`${playerTestId}.turn`}
                  >
                    {turn}
                  </Text>
                ) : (
                  <Text
                    maxFontSizeMultiplier={1.6}
                    style={[styles.detail, { color: colors.feltMuted }]}
                  >
                    Seat {player.seat + 1}
                  </Text>
                )}
                {player.connected ? null : (
                  <Text
                    maxFontSizeMultiplier={1.6}
                    style={[
                      styles.offline,
                      {
                        backgroundColor: colors.danger,
                        color: colors.dangerText,
                      },
                    ]}
                    testID={`${playerTestId}.offline`}
                  >
                    Offline
                  </Text>
                )}
              </View>
            </View>
            {last ? (
              <CardFace
                card={last}
                size={25}
                style={styles.lastCard}
                testID={`${playerTestId}.lastCard`}
              />
            ) : (
              // Holds the space before the first card, so names do not shift.
              <View style={[styles.noCard, { borderColor: colors.feltLine }]} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    columnGap: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 6,
  },
  // The border keeps its width when the turn moves, so the board stays put.
  player: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.5,
    flexBasis: '48%',
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    minWidth: 0,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  active: { backgroundColor: 'rgba(9,49,39,0.53)' },
  identity: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: '700', lineHeight: 19 },
  details: {
    alignItems: 'center',
    columnGap: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  detail: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
  offline: {
    borderRadius: 4,
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 14,
    overflow: 'hidden',
    paddingHorizontal: 4,
  },
  lastCard: { borderRadius: 3 },
  noCard: {
    borderRadius: 3,
    borderStyle: 'dashed',
    borderWidth: 1,
    height: 35,
    width: 25,
  },
});
