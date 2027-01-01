import { closeAuthedWebSocketsForCredentialChange } from '../../api/ws.ts';
import {
  clearGuestGames,
  saveGuestGame,
  saveGuestToken,
} from '../../auth/guest-store.ts';

type GuestSeat = {
  gameId: string;
  guestToken: string;
  guestName: string;
  inviteCode: string;
  status: string;
};

type GuestAccess = {
  key: string;
  accepted?: GuestSeat;
  running?: Promise<string>;
};

// A one-time claim may outlive the screen. Retry storage, never the claim.
const pending = new Map<string, GuestAccess>();

export async function clearGuestAccess(): Promise<void> {
  // Invalidate pending invites before awaiting storage. A claim
  // still on the network must never start saving after account deletion.
  const claims = new Set(pending.values());
  pending.clear();
  const ids: string[] = [];
  const writes: Promise<string>[] = [];
  for (const claim of claims) {
    if (!claim.accepted) continue;
    // A token may already be in SecureStore even if the registry write failed.
    ids.push(claim.accepted.gameId);
    if (claim.running) writes.push(claim.running);
  }
  await Promise.allSettled(writes);
  await clearGuestGames(ids);
}

export function ensureGuestAccess(
  key: string,
  request: () => Promise<GuestSeat>,
): Promise<string> {
  const access: GuestAccess = pending.get(key) ?? { key };
  pending.set(key, access);
  access.running ??= save().finally(() => {
    access.running = undefined;
    if (!access.accepted && pending.get(access.key) === access)
      pending.delete(access.key);
  });
  return access.running;

  function requireCurrentClaim() {
    if (pending.get(access.key) !== access)
      throw new Error('Guest access cleared.');
  }

  async function save() {
    const seat = access.accepted ?? (await request());
    requireCurrentClaim();
    access.accepted = seat;
    const { gameId, guestToken, guestName, inviteCode, status } = seat;
    try {
      await saveGuestToken(gameId, guestToken);
      requireCurrentClaim();
      closeAuthedWebSocketsForCredentialChange();
      await saveGuestGame({
        gameId,
        guestName,
        inviteCode,
        joinedAt: new Date().toISOString(),
        lastKnownStatus: status,
      });
    } catch {
      requireCurrentClaim();
      throw new Error(
        'Could not save guest access. Keep the app open and try again.',
      );
    }
    requireCurrentClaim();
    pending.delete(access.key);
    return `/game/${encodeURIComponent(gameId)}`;
  }
}
