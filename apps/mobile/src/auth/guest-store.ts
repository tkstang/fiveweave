import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const GUEST_GAME_REGISTRY_KEY = 'sequence-guest-games';
export const GUEST_TOKEN_KEY_PREFIX = 'sequence.guest.';

export type GuestGameEntry = {
  gameId: string;
  inviteCode: string;
  guestName: string;
  joinedAt: string;
  lastKnownStatus: string;
};

function guestTokenKey(gameId: string) {
  return `${GUEST_TOKEN_KEY_PREFIX}${gameId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toGuestGameEntry(value: unknown): GuestGameEntry | null {
  if (!isRecord(value)) return null;

  const { gameId, guestName, inviteCode, joinedAt, lastKnownStatus } = value;

  if (
    typeof gameId !== 'string' ||
    typeof guestName !== 'string' ||
    typeof inviteCode !== 'string' ||
    typeof joinedAt !== 'string' ||
    typeof lastKnownStatus !== 'string'
  ) {
    return null;
  }

  return { gameId, guestName, inviteCode, joinedAt, lastKnownStatus };
}

async function readRegistry(): Promise<GuestGameEntry[]> {
  const raw = await AsyncStorage.getItem(GUEST_GAME_REGISTRY_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed.flatMap((entry) => {
      const normalized = toGuestGameEntry(entry);
      return normalized ? [normalized] : [];
    });
  } catch {
    return [];
  }
}

async function writeRegistry(entries: GuestGameEntry[]): Promise<void> {
  await AsyncStorage.setItem(GUEST_GAME_REGISTRY_KEY, JSON.stringify(entries));
}

// Revoked games can finish removing seats while account deletion clears all
// guest data. Serialize read-modify-write operations,
// so an older snapshot can never restore the list after a clear.
let registryIdle = Promise.resolve();

function withRegistry<T>(work: (entries: GuestGameEntry[]) => Promise<T> | T) {
  const result = registryIdle.then(readRegistry).then(work);
  registryIdle = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export async function saveGuestToken(
  gameId: string,
  token: string,
): Promise<void> {
  await SecureStore.setItemAsync(guestTokenKey(gameId), token);
}

export async function getGuestToken(gameId: string): Promise<string | null> {
  return SecureStore.getItemAsync(guestTokenKey(gameId));
}

export async function saveGuestGame(entry: GuestGameEntry): Promise<void> {
  await withRegistry((entries) =>
    writeRegistry([
      entry,
      ...entries.filter((item) => item.gameId !== entry.gameId),
    ]),
  );
}

export async function listGuestGames(): Promise<GuestGameEntry[]> {
  const entries = await withRegistry((current) => current);

  return entries.reduce<GuestGameEntry[]>((sorted, entry) => {
    const entryTime = Date.parse(entry.joinedAt);
    const index = sorted.findIndex(
      (candidate) => Date.parse(candidate.joinedAt) < entryTime,
    );

    if (index === -1) {
      return [...sorted, entry];
    }

    return [...sorted.slice(0, index), entry, ...sorted.slice(index)];
  }, []);
}

export async function removeGuestGame(gameId: string): Promise<void> {
  await withRegistry(async (entries) => {
    await SecureStore.deleteItemAsync(guestTokenKey(gameId));
    const remaining = entries.filter((entry) => entry.gameId !== gameId);
    if (remaining.length !== entries.length) await writeRegistry(remaining);
  });
}

export async function updateGuestGameStatus(
  gameId: string,
  lastKnownStatus: string,
): Promise<void> {
  await withRegistry(async (entries) => {
    const entry = entries.find((item) => item.gameId === gameId);
    if (!entry || entry.lastKnownStatus === lastKnownStatus) return;
    entry.lastKnownStatus = lastKnownStatus;
    await writeRegistry(entries);
  });
}

export async function clearGuestGames(partialIds: string[]): Promise<void> {
  await withRegistry(async (entries) => {
    const ids = new Set([
      ...partialIds,
      ...entries.map((entry) => entry.gameId),
    ]);
    await Promise.all(
      Array.from(ids, (id) => SecureStore.deleteItemAsync(guestTokenKey(id))),
    );
    await AsyncStorage.removeItem(GUEST_GAME_REGISTRY_KEY);
  });
}
