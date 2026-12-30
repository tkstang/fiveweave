import * as SecureStore from 'expo-secure-store';

type SignOutArgs = { fetchOptions: { signal: AbortSignal } };

const mockSession = { data: null as object | null, isRefetching: false };
const mockSignOut = jest.fn<Promise<unknown>, [SignOutArgs]>();

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn() }));
jest.mock('@better-auth/expo/client', () => ({
  expoClient: () => ({
    fetchPlugins: [
      {
        init: async (url: string) => {
          if (url.endsWith('/sign-out')) mockClearDevice();
        },
        hooks: { onSuccess: () => mockSave() },
      },
    ],
  }),
}));
jest.mock('better-auth/react', () => ({
  createAuthClient: () => ({
    $store: {
      atoms: {
        session: {
          get: () => mockSession,
        },
      },
    },
    signOut: (args: SignOutArgs) => mockSignOut(args),
  }),
}));

import { AUTH_SECURE_STORE_KEYS, createAuthClientConfig } from './client.ts';
import { getLogoutStatus, logout, SIGN_OUT_TIMEOUT_MS } from './logout.ts';

const [COOKIE_KEY, SESSION_KEY] = AUTH_SECURE_STORE_KEYS;
const getItemAsync = jest.mocked(SecureStore.getItemAsync);
let stored: Record<string, string>;

function mockClearDevice() {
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
  // The status is module state, so leave it idle for the next test.
  mockSignOut.mockImplementation(async () => mockClearDevice());
  getItemAsync.mockImplementation(async (key) => stored[key] ?? null);
  await logout();
});

it('stays pending and ignores repeated presses until the request settles', async () => {
  let settle: (() => void) | undefined;
  mockSignOut.mockImplementation(() => {
    mockClearDevice();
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
      mockClearDevice();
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
      mockClearDevice();
      stored[key] = kept;
    });
    await logout();
    expect(getLogoutStatus()).toBe('failed');

    mockSignOut.mockImplementationOnce(async () => mockClearDevice());
    await logout();
    expect(getLogoutStatus()).toBe('idle');
  },
);

const mockSave = jest.fn<Promise<void>, []>();
const refreshUrl = 'https://example.test/api/auth/get-session';
const logoutUrl = 'https://example.test/api/auth/sign-out';

function refreshFixture() {
  const config = createAuthClientConfig({
    apiUrl: 'https://example.test',
    wsUrl: 'wss://example.test',
  });
  const transport = config.plugins[0]!.fetchPlugins[0]!;
  const signal = new AbortController().signal;
  const save = () =>
    transport.hooks.onSuccess({
      request: { url: refreshUrl, signal },
    } as Parameters<typeof transport.hooks.onSuccess>[0]);
  const begin = () => transport.init(refreshUrl, { signal });
  const clear = () => transport.init(logoutUrl, {});
  return { begin, save, clear };
}

it('rejects a late authenticated response even if the logout request failed', async () => {
  const refresh = refreshFixture();
  await refresh.begin();
  await refresh.clear();
  await expect(refresh.save()).rejects.toThrow('Stale session refresh');
  expect(mockSave).not.toHaveBeenCalled();
});

it('finishes an earlier cache write before clearing the device', async () => {
  const refresh = refreshFixture();
  await refresh.begin();
  let publish!: () => void;
  mockSave.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        publish = () => {
          stored[SESSION_KEY] = '{"user":{}}';
          resolve();
        };
      }),
  );
  const saving = refresh.save();
  const clearing = refresh.clear();
  publish();
  await expect(saving).rejects.toThrow('Stale session refresh');
  await clearing;
  expect(stored[SESSION_KEY]).toBe('{}');
});

it('does not wait for a new credentialless refresh after sign-out', async () => {
  mockSignOut.mockImplementationOnce(async () => {
    mockClearDevice();
    mockSession.isRefetching = true;
  });
  await logout();
  expect(getLogoutStatus()).toBe('idle');
});

it('keeps login blocked when the live session survives storage cleanup', async () => {
  mockSignOut.mockImplementationOnce(async () => {
    mockClearDevice();
    mockSession.data = { user: { id: 'player' } };
  });
  await logout();
  expect(getLogoutStatus()).toBe('failed');
});

it('fails when secure storage cannot be read back', async () => {
  mockSignOut.mockImplementationOnce(async () => mockClearDevice());
  getItemAsync.mockRejectedValue(new Error('Keychain locked'));

  await logout();

  expect(getLogoutStatus()).toBe('failed');
});
