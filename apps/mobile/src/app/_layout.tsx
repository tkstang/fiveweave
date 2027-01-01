import 'react-native-gesture-handler';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import {
  createSequenceQueryClient,
  createSequenceTRPCClient,
  TRPCProvider,
} from '../api/client.ts';
import { hasCachedSession, useSession } from '../auth/client.ts';
import { HomeRoute } from '../auth/home-route.ts';
import { useLogoutStatus } from '../auth/logout.ts';
import { ThemeProvider } from '../theme/theme-provider.tsx';

// Restoring from SecureStore takes milliseconds. The limit only matters when the
// cached session is unusable and the session request hangs.
const SESSION_RESTORE_TIMEOUT_MS = 2_000;

export default function RootLayout() {
  const [queryClient] = useState(() => createSequenceQueryClient());
  const [trpcClient] = useState(() => createSequenceTRPCClient());
  const session = useSession();
  const isSignedIn = Boolean(session.data?.user);
  const logoutStatus = useLogoutStatus();
  // Keep Settings mounted for a wrong password. If Expo already cleared
  // the session, block Login until the deletion cleanup has finished.
  const isLoggingOut =
    logoutStatus === 'deleting' ? !isSignedIn : logoutStatus !== 'idle';
  const [isRestoring, setIsRestoring] = useState(hasCachedSession);

  useEffect(() => {
    // The next player on this device must not inherit cached game data.
    if (isLoggingOut) queryClient.clear();
  }, [isLoggingOut, queryClient]);

  if (isRestoring && (session.data || !session.isPending)) {
    setIsRestoring(false);
  }

  useEffect(() => {
    if (!isRestoring) return;
    const timeout = setTimeout(
      () => setIsRestoring(false),
      SESSION_RESTORE_TIMEOUT_MS,
    );
    return () => clearTimeout(timeout);
  }, [isRestoring]);

  // Mounting the guards before the cached session is back would treat a
  // signed-in user as signed out and drop the route the app was opened on.
  if (isRestoring) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <TRPCProvider trpcClient={trpcClient} queryClient={queryClient}>
          <HomeRoute value={isSignedIn ? '/' : '/login'}>
            <ThemeProvider>
              <Stack screenOptions={{ headerShown: false }}>
                {/* While logging out this is the only route, so the router drops
                  open games and no one can log in before it settles. */}
                <Stack.Protected guard={isLoggingOut}>
                  <Stack.Screen name="signing-out" />
                </Stack.Protected>
                <Stack.Protected guard={isSignedIn && !isLoggingOut}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="create" />
                  <Stack.Screen name="history" />
                  <Stack.Screen name="settings" />
                </Stack.Protected>
                <Stack.Protected guard={!isSignedIn && !isLoggingOut}>
                  <Stack.Screen name="(auth)/login" />
                  <Stack.Screen name="(auth)/signup" />
                </Stack.Protected>
                <Stack.Protected guard={!isLoggingOut}>
                  <Stack.Screen name="join/index" />
                  <Stack.Screen name="join/[code]" />
                  <Stack.Screen name="game/[id]" />
                  <Stack.Screen name="credits" />
                  <Stack.Screen name="dev" />
                </Stack.Protected>
              </Stack>
            </ThemeProvider>
          </HomeRoute>
        </TRPCProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
