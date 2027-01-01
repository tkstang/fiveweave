import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { useEffect } from 'react';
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

let mockDeviceCleared = true;
let mockSettleSignOut = () => {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => {} },
}));

const mockQueryClient = new QueryClient();

jest.mock('../api/client.ts', () => ({
  createSequenceQueryClient: () => mockQueryClient,
  createSequenceTRPCClient: () => ({}),
  TRPCProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../auth/client.ts', () => ({
  hasCachedSession: () => false,
  isSignedOutOnDevice: async () => mockDeviceCleared,
  // Like the Expo client, drop the session before the request settles.
  signOut: () => {
    mockSession.set(mockSignedOut);
    return new Promise<void>((resolve) => {
      mockSettleSignOut = resolve;
    });
  },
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
import Credits from '../app/credits.tsx';
import JoinCodeEntryScreen from '../app/join/index.tsx';
import SettingsRoute from '../app/settings.tsx';
import SigningOutRoute from '../app/signing-out.tsx';
import { beginAccountDeletion, logout } from '../auth/logout.ts';

const openStreams = new Set<string>();

function GameRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useEffect(() => {
    openStreams.add(id);
    return () => {
      openStreams.delete(id);
    };
  }, [id]);
  return <Text>Game {id}</Text>;
}

const stub = () => null;

afterEach(() => {
  // renderRouter turns fake timers on.
  jest.useRealTimers();
});

const routes = {
  _layout: RootLayout,
  index: () => <Text>Dashboard</Text>,
  create: stub,
  history: stub,
  settings: SettingsRoute,
  'signing-out': SigningOutRoute,
  '(auth)/login': () => <Text>Login form</Text>,
  '(auth)/signup': stub,
  'join/index': JoinCodeEntryScreen,
  'join/[code]': stub,
  'game/[id]': GameRoute,
  credits: Credits,
  dev: stub,
};

async function openSettingsOverGames() {
  await renderRouter(routes);
  await act(async () => router.push('/game/one'));
  await act(async () => router.push('/game/two'));
  await act(async () => router.push('/game/three'));
  await act(async () => router.push('/settings'));
}

beforeEach(() => {
  mockSession.value = mockSignedIn;
  mockDeviceCleared = true;
});

it.each([
  [mockSignedOut, 'Login form'],
  [mockSignedIn, 'Dashboard'],
] as const)(
  'leaves a cold join link for the available home screen (%j)',
  async (session, home) => {
    mockSession.value = session;
    await renderRouter(routes, { initialUrl: '/join' });
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText(home)).toBeOnTheScreen();
  },
);

it('returns from credits to the previous screen when one exists', async () => {
  mockSession.value = mockSignedOut;
  await renderRouter(routes, { initialUrl: '/join' });
  await act(async () => router.push('/credits'));
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Join game')).toBeOnTheScreen();
});

it('keeps login blocked if deletion clears the session before guest cleanup', async () => {
  await openSettingsOverGames();
  await act(async () => {
    beginAccountDeletion();
  });
  expect(screen.getByTestId('settings.logout')).toBeOnTheScreen();
  await act(async () => mockSession.set(mockSignedOut));
  expect(screen.getByText('Logging out…')).toBeOnTheScreen();
  expect(screen.queryByText('Login form')).toBeNull();
  await act(async () => {
    void logout('after-deletion');
  });
  expect(screen.queryByText('Login form')).toBeNull();
  await act(async () => mockSettleSignOut());
  expect(screen.getByText('Login form')).toBeOnTheScreen();
});

it('drops open games at once and holds login until logout settles', async () => {
  await openSettingsOverGames();
  expect(openStreams.size).toBe(3);
  mockQueryClient.setQueryData(['game', 'myGames'], ['Ada’s game']);

  await fireEvent.press(screen.getByTestId('settings.logout'));

  expect(screen.getByText('Logging out…')).toBeOnTheScreen();
  expect(openStreams.size).toBe(0);
  await act(async () => router.push('/login'));
  expect(screen.queryByText('Login form')).toBeNull();

  await act(async () => mockSettleSignOut());
  expect(screen.getByText('Login form')).toBeOnTheScreen();

  // Guests can still open a game link after logout.
  await act(async () => router.push('/game/guest'));
  expect(screen.getByText('Game guest')).toBeOnTheScreen();
  await act(async () => router.back());

  await act(async () => mockSession.set(mockSignedIn));
  await act(async () => router.replace('/'));
  expect(screen.getByText('Dashboard')).toBeOnTheScreen();
  expect(router.canGoBack()).toBe(false);
  expect(mockQueryClient.getQueryData(['game', 'myGames'])).toBeUndefined();
});

it('offers a retry when the device still holds the login', async () => {
  mockDeviceCleared = false;
  await openSettingsOverGames();
  await fireEvent.press(screen.getByTestId('settings.logout'));
  await act(async () => mockSettleSignOut());

  expect(screen.getByRole('alert')).toHaveTextContent(/try again/i);
  expect(screen.queryByText('Login form')).toBeNull();

  mockDeviceCleared = true;
  await fireEvent.press(screen.getByTestId('auth.signing-out.retry'));
  await act(async () => mockSettleSignOut());
  expect(screen.getByText('Login form')).toBeOnTheScreen();
});
