import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

const mockSignedIn = { data: { user: { name: 'Ada' } }, isPending: false };
const mockSignedOut = { data: null, isPending: false };
const mockSession = {
  listeners: new Set<() => void>(),
  value: mockSignedIn as typeof mockSignedIn | typeof mockSignedOut,
  set(value: typeof mockSignedIn | typeof mockSignedOut) {
    mockSession.value = value;
    for (const listener of mockSession.listeners) listener();
  },
};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => {} },
}));

jest.mock('../api/client.ts', () => ({
  createSequenceQueryClient: () =>
    new (jest.requireActual<typeof import('@tanstack/react-query')>(
      '@tanstack/react-query',
    ).QueryClient)(),
  createSequenceTRPCClient: () => ({}),
  TRPCProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../auth/client.ts', () => ({
  authClient: {
    $store: { atoms: { session: { get: () => mockSession.value } } },
  },
  hasCachedSession: () => false,
  signOut: async () => mockSession.set(mockSignedOut),
  useSession: () =>
    jest.requireActual<typeof import('react')>('react').useSyncExternalStore(
      (listener) => {
        mockSession.listeners.add(listener);
        return () => mockSession.listeners.delete(listener);
      },
      () => mockSession.value,
    ),
}));

import RootLayout from '../app/_layout.tsx';
import SettingsRoute from '../app/settings.tsx';

function GameRoute() {
  return <Text>Game {useLocalSearchParams<{ id: string }>().id}</Text>;
}

const stub = () => null;

afterEach(() => {
  // renderRouter turns fake timers on.
  jest.useRealTimers();
});

it('logs out to login and drops games opened from links', async () => {
  await renderRouter({
    _layout: RootLayout,
    index: () => <Text>Dashboard</Text>,
    create: stub,
    history: stub,
    settings: SettingsRoute,
    '(auth)/login': () => <Text>Log in</Text>,
    '(auth)/signup': stub,
    'join/index': stub,
    'join/[code]': stub,
    'game/[id]': GameRoute,
    credits: stub,
  });
  await act(async () => router.push('/game/one'));
  await act(async () => router.push('/game/two'));
  await act(async () => router.push('/game/three'));
  await act(async () => router.push('/settings'));

  await fireEvent.press(screen.getByTestId('settings.logout'));

  expect(screen.getByText('Log in')).toBeOnTheScreen();
  expect(screen.queryByText(/^Game/)).toBeNull();

  await act(async () => mockSession.set(mockSignedIn));
  await act(async () => router.replace('/'));

  expect(screen.getByText('Dashboard')).toBeOnTheScreen();
  expect(router.canGoBack()).toBe(false);
});
