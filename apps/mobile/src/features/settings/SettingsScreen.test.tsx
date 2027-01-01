import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  userEvent,
  waitFor,
} from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';

import { getLogoutStatus, logout } from '../../auth/logout.ts';
import { ThemeProvider } from '../../theme/theme-provider.tsx';
import { THEME_STORAGE_KEY } from '../../theme/use-theme.ts';
import { SettingsScreen } from './SettingsScreen.tsx';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      version: '9.8.7',
    },
  },
}));

jest.mock('../../auth/logout.ts', () => {
  const actual = jest.requireActual('../../auth/logout.ts');
  return { ...actual, logout: jest.fn(actual.logout) };
});

var mockAccounts = jest.fn();

var mockDelete = jest.fn();
jest.mock('expo-secure-store', () => ({ deleteItemAsync: jest.fn() }));
jest.mock('../../api/cookies.ts', () => ({
  setActiveGameCookieGameId: jest.fn(),
}));
jest.mock('../../api/ws.ts', () => ({
  closeAuthedWebSocketsForCredentialChange: jest.fn(),
}));
jest.mock('../../auth/client.ts', () => ({
  signOut: async () => {},
  isSignedOutOnDevice: async () => true,
  authClient: {
    listAccounts: () => mockAccounts(),
    $fetch: (...args: unknown[]) => mockDelete(...args),
    $store: { atoms: {} },
  },
}));
const asyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

beforeEach(() => {
  mockAccounts.mockResolvedValue({ data: [{ providerId: 'credential' }] });
  asyncStorage.getItem.mockResolvedValue(null);
  asyncStorage.setItem.mockResolvedValue();
  jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('light');
  jest.spyOn(Appearance, 'setColorScheme').mockImplementation(jest.fn());
  jest.spyOn(Appearance, 'addChangeListener').mockImplementation(() => ({
    remove: jest.fn(),
  }));
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe('SettingsScreen', () => {
  it('restores large board faces and lets the player switch back to full cards', async () => {
    asyncStorage.getItem.mockImplementation(async (key) =>
      key === 'sequence-board-faces' ? 'large' : null,
    );
    const { getByLabelText } = await render(
      <ThemeProvider>
        <SettingsScreen />
      </ThemeProvider>,
    );
    const control = () => getByLabelText('Large ranks and suits');
    await waitFor(() => expect(control().props.value).toBe(true));
    await fireEvent(control(), 'valueChange', false);
    expect(control().props.value).toBe(false);
    expect(asyncStorage.setItem).toHaveBeenCalledWith(
      'sequence-board-faces',
      'full',
    );
  });

  it('renders theme controls, logout, and the app version', async () => {
    const { getByLabelText, getByTestId, getByText } = await render(
      <ThemeProvider>
        <SettingsScreen />
      </ThemeProvider>,
    );

    expect(getByTestId('settings.screen')).toBeTruthy();
    expect(getByTestId('settings.theme.tabs')).toBeTruthy();
    expect(getByTestId('settings.theme.system')).toBeTruthy();
    expect(getByTestId('settings.theme.light')).toBeTruthy();
    expect(getByTestId('settings.theme.dark')).toBeTruthy();
    expect(getByLabelText('Use system theme')).toBeTruthy();
    expect(getByTestId('settings.logout')).toBeTruthy();
    expect(getByTestId('settings.version')).toBeTruthy();
    expect(getByText('Version 9.8.7')).toBeTruthy();

    await waitFor(() =>
      expect(asyncStorage.getItem).toHaveBeenCalledWith(THEME_STORAGE_KEY),
    );
  });

  it('persists theme mode changes through ThemeProvider', async () => {
    const user = userEvent.setup();
    const { getByTestId } = await render(
      <ThemeProvider>
        <SettingsScreen />
      </ThemeProvider>,
    );

    await waitFor(() =>
      expect(
        getByTestId('settings.theme.system').props.accessibilityState,
      ).toMatchObject({ selected: true }),
    );

    await user.press(getByTestId('settings.theme.dark'));

    await waitFor(() =>
      expect(asyncStorage.setItem).toHaveBeenCalledWith(
        THEME_STORAGE_KEY,
        'dark',
      ),
    );
    expect(Appearance.setColorScheme).toHaveBeenCalledWith('dark');
    expect(
      getByTestId('settings.theme.dark').props.accessibilityState,
    ).toMatchObject({ selected: true });

    await user.press(getByTestId('settings.theme.system'));

    await waitFor(() =>
      expect(asyncStorage.setItem).toHaveBeenCalledWith(
        THEME_STORAGE_KEY,
        'system',
      ),
    );
    expect(Appearance.setColorScheme).toHaveBeenCalledWith('unspecified');
  });
});

it('keeps data on cancel or password failure, then clears cached games and logs out on confirmed deletion', async () => {
  const queries = new QueryClient();
  queries.setQueryData(['games'], ['private']);
  asyncStorage.getItem.mockImplementation(async (key) =>
    key === 'sequence-guest-games'
      ? JSON.stringify([
          {
            gameId: 'prior',
            inviteCode: 'TEST',
            guestName: 'Guest',
            joinedAt: '2026-01-01',
            lastKnownStatus: 'lobby',
          },
        ])
      : null,
  );
  const player = userEvent.setup();
  const { getByTestId, getByRole, getByText } = await render(
    <QueryClientProvider client={queries}>
      <ThemeProvider>
        <SettingsScreen />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  await player.press(getByTestId('settings.delete'));
  expect(getByText(/Older game logs may still show/)).toBeVisible();
  expect(getByTestId('settings.confirm')).toBeDisabled();
  expect(
    getByTestId('settings.confirmDelete.scroll').props
      .automaticallyAdjustKeyboardInsets,
  ).toBe(true);
  await player.press(getByTestId('settings.cancel'));
  expect(mockDelete).not.toHaveBeenCalled();
  await player.press(getByTestId('settings.delete'));
  await waitFor(() => expect(getByTestId('settings.password')).toBeVisible());
  await player.type(getByTestId('settings.password'), 'wrong');
  mockDelete.mockResolvedValueOnce({
    error: { code: 'INVALID_PASSWORD', status: 400 },
  });
  await player.press(getByTestId('settings.confirm'));
  expect(getByRole('alert')).toHaveTextContent(/password/i);
  expect(queries.getQueryData(['games'])).toEqual(['private']);
  expect(logout).not.toHaveBeenCalled();
  expect(getLogoutStatus()).toBe('idle');
  await player.clear(getByTestId('settings.password'));
  await player.type(getByTestId('settings.password'), 'correct');
  mockDelete.mockResolvedValueOnce({ data: { success: true } });
  // Signing out mounts Login, which reads the guest list on focus.
  let clearedAtSignOut = false;
  asyncStorage.removeItem.mockImplementationOnce(async () => {
    await Promise.resolve();
    clearedAtSignOut =
      getLogoutStatus() === 'deleting' &&
      jest.mocked(logout).mock.calls.length === 0;
  });
  await player.press(getByTestId('settings.confirm'));
  expect(mockDelete).toHaveBeenLastCalledWith('/account/delete', {
    method: 'POST',
    body: { confirm: true, password: 'correct' },
  });
  expect(logout).toHaveBeenCalledTimes(1);
  expect(clearedAtSignOut).toBe(true);
  expect(queries.getQueryData(['games'])).toBeUndefined();
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
    'sequence.guest.prior',
  );
  expect(asyncStorage.removeItem).toHaveBeenCalledWith('sequence-guest-games');
});

it('lets a social account retry a failed lookup without requiring a password', async () => {
  mockAccounts
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: [{ providerId: 'google' }] });
  const player = userEvent.setup();
  const view = await render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider>
        <SettingsScreen />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  await player.press(view.getByTestId('settings.delete'));
  expect(await view.findByRole('alert')).toHaveTextContent(
    /check your sign-in method/,
  );
  expect(view.queryByTestId('settings.password')).toBeNull();
  expect(view.getByTestId('settings.confirm')).toBeDisabled();
  await player.press(view.getByText('Try again'));
  await waitFor(() =>
    expect(view.getByTestId('settings.confirm')).toBeEnabled(),
  );
  expect(view.queryByTestId('settings.password')).toBeNull();
  expect(mockDelete).not.toHaveBeenCalled();
});
