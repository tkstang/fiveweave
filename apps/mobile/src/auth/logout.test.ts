import * as SecureStore from 'expo-secure-store';

type SignOutArgs = { fetchOptions: { signal: AbortSignal } };

const mockSession = { data: null as object | null, isRefetching: false };
const mockListeners = new Set<() => void>();
function finishRefresh() {
  mockSession.isRefetching = false;
  for (const listener of mockListeners) listener();
}
const mockSignOut = jest.fn<Promise<unknown>, [SignOutArgs]>();

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn() }));
jest.mock('@better-auth/expo/client', () => ({ expoClient: jest.fn() }));
jest.mock('better-auth/react', () => ({
  createAuthClient: () => ({
    $store: {
      atoms: {
        session: {
          get: () => mockSession,
          listen: (listener: () => void) => {
            mockListeners.add(listener);
            return () => mockListeners.delete(listener);
          },
        },
      },
    },
    signOut: (args: SignOutArgs) => mockSignOut(args),
  }),
}));

import { AUTH_SECURE_STORE_KEYS } from './client.ts';
import { getLogoutStatus, logout, SIGN_OUT_TIMEOUT_MS } from './logout.ts';

const [COOKIE_KEY, SESSION_KEY] = AUTH_SECURE_STORE_KEYS;
const getItemAsync = jest.mocked(SecureStore.getItemAsync);
let stored: Record<string, string>;

function clearDevice() {
  mockSession.data = null;
  stored = { [COOKIE_KEY]: '{}', [SESSION_KEY]: '{}' };
}

beforeEach(() => {
  mockSession.isRefetching = false;
  mockSession.data = { user: { id: 'player' } };
  stored = { [COOKIE_KEY]: 'ba-chunks:2:0', [SESSION_KEY]: '{"user":{}}' };
  getItemAsync.mockImplementation(async (key) => stored[key] ?? null);
  mockSignOut.mockReset();
});

afterEach(async () => {
  finishRefresh();
  // The status is module state, so leave it idle for the next test.
  mockSignOut.mockImplementation(async () => clearDevice());
  getItemAsync.mockImplementation(async (key) => stored[key] ?? null);
  await logout();
});

it('stays pending and ignores repeated presses until the request settles', async () => {
  let settle: (() => void) | undefined;
  mockSignOut.mockImplementation(() => {
    clearDevice();
    return new Promise<void>((resolve) => {
      settle = resolve;
    });
  });

  const first = logout();
  await logout();

  expect(mockSignOut).toHaveBeenCalledTimes(1);
  expect(getLogoutStatus()).toBe('pending');

  settle?.();
  await first;
  expect(getLogoutStatus()).toBe('idle');
});

it('cancels a stalled request and finishes once the device is cleared', async () => {
  jest.useFakeTimers();
  try {
    mockSignOut.mockImplementation(({ fetchOptions }) => {
      clearDevice();
      return new Promise((_, reject) => {
        fetchOptions.signal.addEventListener('abort', () =>
          reject(new Error('Aborted')),
        );
      });
    });

    const pending = logout();
    await jest.advanceTimersByTimeAsync(SIGN_OUT_TIMEOUT_MS - 1);
    expect(getLogoutStatus()).toBe('pending');

    await jest.advanceTimersByTimeAsync(1);
    await pending;
    expect(getLogoutStatus()).toBe('idle');
  } finally {
    jest.useRealTimers();
  }
});

it.each([
  ['cookie', COOKIE_KEY],
  ['cached session', SESSION_KEY],
])(
  'fails when the stored %s survives, then succeeds on retry',
  async (_, key) => {
    mockSignOut.mockImplementationOnce(async () => {
      const kept = stored[key]!;
      clearDevice();
      stored[key] = kept;
    });
    await logout();
    expect(getLogoutStatus()).toBe('failed');

    mockSignOut.mockImplementationOnce(async () => clearDevice());
    await logout();
    expect(getLogoutStatus()).toBe('idle');
  },
);

it('keeps login blocked if an earlier refresh outlasts a failed logout', async () => {
  mockSession.isRefetching = true;
  mockSignOut.mockImplementationOnce(async () => {
    clearDevice();
    return { error: { status: 503 } };
  });
  await logout();
  expect(getLogoutStatus()).toBe('failed');

  finishRefresh();
  mockSession.data = { user: { id: 'player' } };
  mockSignOut.mockImplementationOnce(async () => clearDevice());
  await logout();
  expect(getLogoutStatus()).toBe('idle');
});

it.each(['empty', 'session', 'cache'])(
  'waits for a refresh overlapping successful logout before checking %s',
  async (outcome) => {
    mockSession.isRefetching = true;
    mockSignOut.mockImplementationOnce(async () => clearDevice());
    const pending = logout();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(getLogoutStatus()).toBe('pending');
    if (outcome === 'session') mockSession.data = { user: { id: 'player' } };
    if (outcome === 'cache') stored[SESSION_KEY] = '{"user":{}}';
    finishRefresh();
    await pending;
    expect(getLogoutStatus()).toBe(outcome === 'empty' ? 'idle' : 'failed');
    expect(mockListeners.size).toBe(0);
  },
);

it('allows a new signed-out refresh during the storage check', async () => {
  mockSignOut.mockImplementationOnce(async () => clearDevice());
  getItemAsync.mockImplementationOnce(async () => {
    mockSession.isRefetching = true;
    return '{}';
  });
  await logout();
  expect(getLogoutStatus()).toBe('idle');
});

it('allows retry if the overlapping refresh never settles', async () => {
  jest.useFakeTimers();
  try {
    mockSession.isRefetching = true;
    mockSignOut.mockImplementationOnce(async () => clearDevice());
    const pending = logout();
    await jest.advanceTimersByTimeAsync(SIGN_OUT_TIMEOUT_MS);
    await pending;
    expect(getLogoutStatus()).toBe('failed');
    expect(mockListeners.size).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

it('keeps login blocked when the live session survives storage cleanup', async () => {
  mockSignOut.mockImplementationOnce(async () => {
    clearDevice();
    mockSession.data = { user: { id: 'player' } };
  });
  await logout();
  expect(getLogoutStatus()).toBe('failed');
});

it('fails when secure storage cannot be read back', async () => {
  mockSignOut.mockImplementationOnce(async () => clearDevice());
  getItemAsync.mockRejectedValue(new Error('Keychain locked'));

  await logout();

  expect(getLogoutStatus()).toBe('failed');
});
