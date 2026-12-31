import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, type BadgeVariant } from '../../components/Badge.tsx';
import { Card } from '../../components/Card.tsx';
import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { useTheme } from '../../theme/use-theme.ts';
import {
  describeGame,
  finishedDate,
  gameResult,
  teamName,
} from '../game-summary.ts';

export interface DashboardGame {
  gameId: string;
  inviteCode: string;
  status: string;
  playerCount: number;
  mode: string;
  local: boolean;
  round: number;
  expiresAt: string | null;
  finishedAt: string | null;
  winnerTeam: number | null;
  endReason: string | null;
  mySeat: number;
  myTeam: number;
  opponents: string[];
  result: 'win' | 'loss' | 'none';
}

export type DashboardGameKind = 'resumable' | 'recent';

export interface GameCardProps {
  game: DashboardGame;
  kind: DashboardGameKind;
  onPress: (game: DashboardGame) => void;
}

function describePlayers(game: DashboardGame): string {
  if (game.opponents.length === 0) return 'Solo game';

  // For team games the server lists teammates alongside opponents.
  const names = game.opponents.join(', ');
  return game.local || game.playerCount > 3 ? `With ${names}` : `vs ${names}`;
}

function statusVariant(status: string): BadgeVariant {
  if (status === 'saved') {
    return 'saved';
  }
  if (status === 'frozen') {
    return 'frozen';
  }
  if (status === 'lobby') {
    return 'accent';
  }
  return 'neutral';
}

function resumableMeta(game: DashboardGame) {
  const notes = [`Round ${game.round}`];
  if (game.local) {
    notes.push('Resume on this device');
  } else {
    notes.push(`Your team: ${teamName(game.myTeam)}`);
    if (game.status === 'frozen' || game.status === 'saved') {
      notes.push('Everyone must return');
    }
  }
  if (game.expiresAt) {
    const expiry = new Date(game.expiresAt);
    notes.push(
      `Expires ${expiry.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })}`,
    );
  }
  return notes.join(' · ');
}

export function GameCard({ game, kind, onPress }: GameCardProps) {
  const { colors } = useTheme();
  const players = describePlayers(game);
  const resumable = kind === 'resumable';
  const meta = resumable
    ? resumableMeta(game)
    : [describeGame(game), finishedDate(game.finishedAt)]
        .filter(Boolean)
        .join(' · ');
  const badge = resumable
    ? { label: game.status.toUpperCase(), variant: statusVariant(game.status) }
    : gameResult(game);
  const label = [
    game.local ? 'Local game' : 'Game',
    players,
    resumable ? game.status : badge.label,
    meta,
  ].join(', ');

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => onPress(game)}
      style={({ pressed }) => [pressed ? styles.pressed : null]}
      testID={testId('dashboard', kind, game.gameId)}
    >
      <Card>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={[styles.roster, { color: colors.text }]}>
              {players}
            </Text>
            <View style={styles.badges}>
              {game.local ? (
                <Badge
                  size="sm"
                  testID={testId('dashboard', kind, game.gameId, 'local')}
                  variant="neutral"
                >
                  LOCAL
                </Badge>
              ) : null}
              <Badge
                size="sm"
                testID={testId(
                  'dashboard',
                  kind,
                  game.gameId,
                  resumable ? 'status' : 'result',
                )}
                variant={badge.variant}
              >
                {badge.label}
              </Badge>
            </View>
          </View>
          <Text style={[styles.meta, { color: colors.textMuted }]}>{meta}</Text>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  header: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  badges: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
    maxWidth: '100%',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'flex-end',
  },
  roster: {
    flexGrow: 1,
    flexBasis: 120,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.82,
  },
});
