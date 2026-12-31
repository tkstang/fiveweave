import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTRPC } from '../api/client.ts';
import { mapTRPCErrorToPolicy } from '../api/error-policy.ts';
import { useSession } from '../auth/client.ts';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { CardFan } from '../components/CardFan.tsx';
import { Felt, useFeltStatusBar } from '../components/Felt.tsx';
import { Text } from '../components/Text.tsx';
import {
  GameCard,
  type DashboardGame,
} from '../features/dashboard/GameCard.tsx';
import { testId } from '../test/test-ids.ts';
import {
  nativeDisplayFont,
  nativeRadius,
  nativeSpace,
  nativeTypography,
} from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

function gameRoute(game: DashboardGame): string {
  const id = encodeURIComponent(game.gameId);
  if (game.status === 'finished') {
    return `/game/${id}?view=game-over`;
  }
  return `/game/${id}`;
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const trpc = useTRPC();
  const myGames = useQuery(trpc.game.myGames.queryOptions());
  const user = useSession().data?.user;
  const identity = user?.name?.trim() || user?.email;
  const initial = identity ? Array.from(identity)[0]?.toUpperCase() : null;
  useFeltStatusBar();
  const data = myGames.data as
    | { recents?: DashboardGame[]; resumables?: DashboardGame[] }
    | undefined;
  const resumables = data?.resumables ?? [];
  const recents = data?.recents ?? [];
  const dashboardError =
    myGames.isError && mapTRPCErrorToPolicy(myGames.error) !== 'redirect-login';

  useEffect(() => {
    if (
      myGames.isError &&
      mapTRPCErrorToPolicy(myGames.error) === 'redirect-login'
    ) {
      router.replace('/login');
    }
  }, [myGames.error, myGames.isError]);

  function openGame(game: DashboardGame) {
    router.push(gameRoute(game) as Href);
  }

  return (
    <View
      style={[styles.page, { backgroundColor: colors.bg }]}
      testID={testId('dashboard', 'screen')}
    >
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={{ backgroundColor: colors.slate }}
      >
        <View style={styles.bar} testID={testId('dashboard', 'header')}>
          <View
            accessible
            accessibilityRole="header"
            accessibilityLabel="Fiveweave"
            style={styles.brand}
          >
            <Text style={[styles.spade, { color: colors.gold }]}>♠︎</Text>
            <Text style={[styles.wordmark, { color: colors.textOnDark }]}>
              Fiveweave
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Open settings"
            accessibilityHint={
              identity ? `Signed in as ${identity}` : undefined
            }
            accessibilityRole="button"
            onPress={() => router.push('./settings')}
            style={({ pressed }) => [styles.account, pressed && styles.pressed]}
            testID={testId('dashboard', 'settings')}
          >
            {initial ? (
              <View style={[styles.initial, { borderColor: colors.gold }]}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[nativeTypography.badgeLarge, { color: colors.gold }]}
                >
                  {initial}
                </Text>
              </View>
            ) : null}
            <Text
              style={[
                nativeTypography.bannerTitle,
                { color: colors.textOnDark },
              ]}
            >
              Settings
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
      <SafeAreaView
        style={styles.page}
        edges={['bottom', 'left', 'right']}
        testID={testId('dashboard', 'screen', 'content')}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              onRefresh={() => {
                void myGames.refetch();
              }}
              refreshing={myGames.isFetching}
              tintColor={colors.accent}
            />
          }
          testID={testId('dashboard', 'scroll')}
        >
          <View
            style={[
              styles.hero,
              {
                backgroundColor: colors.feltDark,
                borderColor: colors.feltLine,
              },
            ]}
          >
            <Felt />
            <CardFan />
            <Text
              accessibilityRole="header"
              style={[styles.heroTitle, { color: colors.textOnDark }]}
            >
              Shall we play?
            </Text>
            <Button
              accessibilityLabel="Create a new game"
              block
              onPress={() => router.push('./create')}
              size="lg"
              testID={testId('dashboard', 'create')}
              variant="gold"
            >
              Create game
            </Button>
            <Button
              accessibilityLabel="Join a game by invite code"
              block
              onPress={() => router.push('./join')}
              size="lg"
              testID={testId('dashboard', 'join')}
              variant="felt"
            >
              Join game
            </Button>
          </View>
          {dashboardError ? (
            <Card variant="sunken" testID={testId('dashboard', 'error')}>
              <View style={styles.stateCard}>
                <Text style={[styles.stateTitle, { color: colors.text }]}>
                  Could not load games
                </Text>
                <Text style={[styles.empty, { color: colors.textMuted }]}>
                  Pull to refresh or try again in a moment.
                </Text>
              </View>
            </Card>
          ) : (
            <>
              <View style={styles.section}>
                <Text
                  accessibilityRole="header"
                  style={[styles.sectionTitle, { color: colors.textMuted }]}
                >
                  Your games
                </Text>
                {myGames.isPending ? (
                  <Text
                    style={[styles.empty, { color: colors.textMuted }]}
                    testID={testId('dashboard', 'resumables', 'loading')}
                  >
                    Loading...
                  </Text>
                ) : resumables.length === 0 ? (
                  <Text
                    style={[styles.empty, { color: colors.textMuted }]}
                    testID={testId('dashboard', 'resumables', 'empty')}
                  >
                    No games to resume right now.
                  </Text>
                ) : (
                  <View style={styles.stack}>
                    {resumables.map((game) => (
                      <GameCard
                        game={game}
                        key={game.gameId}
                        kind="resumable"
                        onPress={openGame}
                      />
                    ))}
                  </View>
                )}
              </View>

              <View style={styles.section}>
                <Text
                  accessibilityRole="header"
                  style={[styles.sectionTitle, { color: colors.textMuted }]}
                >
                  Recent results
                </Text>
                {myGames.isPending ? (
                  <Text
                    style={[styles.empty, { color: colors.textMuted }]}
                    testID={testId('dashboard', 'recents', 'loading')}
                  >
                    Loading...
                  </Text>
                ) : recents.length === 0 ? (
                  <Text
                    style={[styles.empty, { color: colors.textMuted }]}
                    testID={testId('dashboard', 'recents', 'empty')}
                  >
                    No finished games yet.
                  </Text>
                ) : (
                  <View style={styles.stack}>
                    {recents.map((game) => (
                      <GameCard
                        game={game}
                        key={game.gameId}
                        kind="recent"
                        onPress={openGame}
                      />
                    ))}
                  </View>
                )}
              </View>
            </>
          )}
          <Pressable
            accessibilityLabel="Open game history"
            accessibilityRole="link"
            onPress={() => router.push('./history')}
            style={({ pressed }) => [styles.history, pressed && styles.pressed]}
            testID={testId('dashboard', 'history')}
          >
            <Text
              style={[nativeTypography.buttonLabel, { color: colors.accent }]}
            >
              Full history &amp; head-to-head →
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: nativeSpace.lg,
    paddingHorizontal: nativeSpace.lg,
    paddingVertical: nativeSpace.xs,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  spade: { fontSize: 22 },
  wordmark: { ...nativeTypography.title, letterSpacing: -0.7 },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: nativeSpace.sm,
    minHeight: 44,
  },
  initial: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: nativeRadius.pill,
    borderWidth: 1,
    minHeight: 30,
    minWidth: 30,
  },
  history: {
    minHeight: 44,
    justifyContent: 'center',
    marginTop: -nativeSpace.lg,
  },
  pressed: { opacity: 0.65 },
  hero: {
    overflow: 'hidden',
    borderRadius: nativeRadius.xl,
    borderWidth: 1,
    gap: 12,
    padding: 16,
  },
  heroTitle: {
    fontFamily: nativeDisplayFont,
    fontSize: 32,
    fontStyle: 'italic',
    letterSpacing: -1,
    lineHeight: 40,
    textAlign: 'center',
  },
  empty: {
    fontSize: 15,
    lineHeight: 21,
  },
  scrollContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
    padding: nativeSpace.lg,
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
  stateCard: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 23,
  },
});
