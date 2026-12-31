import { StyleSheet, View } from 'react-native';

import { Badge } from '../../components/Badge.tsx';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { Text } from '../../components/Text.tsx';
import { testId } from '../../test/test-ids.ts';
import { nativeTypography } from '../../theme/native-tokens.ts';
import { useTheme } from '../../theme/use-theme.ts';
import { describeGame, finishedDate, gameResult } from '../game-summary.ts';
import type { HistoryGameRow } from './types.ts';

export interface GamesListProps {
  games: HistoryGameRow[];
  hasMore?: boolean;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}

export function GamesList({
  games,
  hasMore = false,
  isLoading = false,
  isLoadingMore = false,
  onLoadMore,
}: GamesListProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.section} testID={testId('history', 'games')}>
      <Text
        accessibilityRole="header"
        style={[styles.sectionTitle, { color: colors.textMuted }]}
      >
        Completed games
      </Text>
      {isLoading ? (
        <Text
          style={[styles.empty, { color: colors.textMuted }]}
          testID={testId('history', 'games', 'loading')}
        >
          Loading...
        </Text>
      ) : games.length === 0 ? (
        <Text
          style={[styles.empty, { color: colors.textMuted }]}
          testID={testId('history', 'games', 'empty')}
        >
          No finished games yet.
        </Text>
      ) : (
        <View style={styles.stack}>
          {games.map((game) => {
            const result = gameResult(game);
            return (
              <Card
                key={game.gameId}
                testID={testId('history', 'game', game.gameId)}
              >
                <View style={styles.gameContent}>
                  <View style={styles.gameHeader}>
                    <View style={styles.badges}>
                      <Badge
                        size="sm"
                        testID={testId(
                          'history',
                          'game',
                          game.gameId,
                          'result',
                        )}
                        variant={result.variant}
                      >
                        {result.label}
                      </Badge>
                      {game.local ? (
                        <Badge
                          size="sm"
                          testID={testId(
                            'history',
                            'game',
                            game.gameId,
                            'local',
                          )}
                          variant="accent"
                        >
                          LOCAL
                        </Badge>
                      ) : null}
                    </View>
                    <Text style={[styles.date, { color: colors.textMuted }]}>
                      {finishedDate(game.finishedAt) ?? 'Finished'}
                    </Text>
                  </View>
                  <Text
                    style={[styles.gameDescription, { color: colors.text }]}
                  >
                    {describeGame(game)}
                  </Text>
                </View>
              </Card>
            );
          })}
        </View>
      )}
      {hasMore ? (
        <Button
          block
          disabled={isLoadingMore}
          onPress={onLoadMore}
          testID={testId('history', 'loadMore')}
          variant="secondary"
        >
          {isLoadingMore ? 'Loading...' : 'Load more'}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badges: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
    maxWidth: '100%',
    flexWrap: 'wrap',
    gap: 6,
  },
  date: {
    fontSize: 13,
    lineHeight: 18,
  },
  empty: {
    fontSize: 15,
    lineHeight: 21,
  },
  gameContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  gameDescription: {
    fontSize: 15,
    lineHeight: 21,
  },
  gameHeader: {
    alignItems: 'center',
    display: 'flex',
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  sectionTitle: {
    ...nativeTypography.eyebrow,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
});
