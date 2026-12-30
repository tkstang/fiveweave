import { useSyncExternalStore } from 'react';

import { isSignedOutOnDevice, signOut } from './client.ts';

export const SIGN_OUT_TIMEOUT_MS = 10_000;

export type LogoutStatus = 'idle' | 'pending' | 'failed';

// Kept outside React because the Expo client clears the session, which unmounts
// Settings, before it sends the request.
let status: LogoutStatus = 'idle';
const listeners = new Set<() => void>();

function setStatus(next: LogoutStatus) {
  status = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLogoutStatus(): LogoutStatus {
  return status;
}

export function useLogoutStatus(): LogoutStatus {
  return useSyncExternalStore(subscribe, getLogoutStatus);
}

/**
 * Signs out and holds the app on the signing-out route until the request has
 * settled, because a late success clears the session again and would undo a new
 * login. A failed request still counts as logged out once the device's copy of
 * the session is gone and no earlier session refresh is running.
 */
export async function logout(): Promise<void> {
  if (status === 'pending') return;
  setStatus('pending');

  // Better Auth's own `timeout` stops once headers arrive. The signal also
  // covers a response body that never finishes.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SIGN_OUT_TIMEOUT_MS);
  // React Native and the DOM both declare AbortSignal, and Better Auth wants both.
  const signal = controller.signal as AbortSignal & RequestInit['signal'];
  let requestSucceeded = false;
  try {
    const result = await signOut({ fetchOptions: { signal } });
    requestSucceeded = !result?.error;
  } catch {
    // The device check below decides the outcome.
  } finally {
    clearTimeout(timeout);
  }

  const cleared = await isSignedOutOnDevice(requestSucceeded);
  setStatus(cleared ? 'idle' : 'failed');
}
