import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { getApiEnv, type ApiEnv } from '../api/env.ts';

export const AUTH_STORAGE_PREFIX = 'sequence.auth';
export const AUTH_BASE_PATH = '/api/auth';
const SESSION_CACHE_KEY = `${AUTH_STORAGE_PREFIX}_session_data`;
export const AUTH_SECURE_STORE_KEYS = [
  `${AUTH_STORAGE_PREFIX}_cookie`,
  SESSION_CACHE_KEY,
] as const;

export const secureStoreSessionStorage = {
  getItem: (key: string) => SecureStore.getItem(key),
  getItemAsync: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItem(key, value),
  setItemAsync: (key: string, value: string) =>
    SecureStore.setItemAsync(key, value),
};

// Signing out leaves `{}` behind, and a signed-out session check leaves `null`.
function isEmptyAuthValue(value: string | null): boolean {
  return !value || value === '{}' || value === 'null';
}

/**
 * Whether the Expo plugin has a session to restore. It restores asynchronously,
 * so `useSession()` starts out empty even for a signed-in user.
 */
export function hasCachedSession(): boolean {
  try {
    return !isEmptyAuthValue(SecureStore.getItem(SESSION_CACHE_KEY));
  } catch {
    return false;
  }
}

/**
 * Whether logout will survive a restart. The Expo plugin logs and swallows
 * SecureStore write errors, so an empty `useSession()` alone does not prove it.
 */
export async function isSignedOutOnDevice(
  requestSucceeded: boolean,
  signal: AbortSignal,
): Promise<boolean> {
  try {
    const session = authClient.$store.atoms.session;
    // Better Auth schedules cancellation after sign-out succeeds. The old
    // refresh can still write to SecureStore and the live session meanwhile.
    if (session?.get().isRefetching) {
      if (!requestSucceeded || signal.aborted) return false;
      await new Promise<void>((resolve) => {
        const stop = session.listen(() => {
          if (!session.get().isRefetching) finish();
        });
        function finish() {
          stop();
          signal.removeEventListener('abort', finish);
          resolve();
        }
        signal.addEventListener('abort', finish);
      });
      if (signal.aborted) return false;
    }
    const stored = await Promise.all(
      AUTH_SECURE_STORE_KEYS.map((key) => SecureStore.getItemAsync(key)),
    );
    // A new refresh started during the reads uses the cleared credentials.
    if (session?.get().data) return false;
    return stored.every(isEmptyAuthValue);
  } catch {
    return false;
  }
}

export function getAuthBaseURL(env: ApiEnv = getApiEnv()) {
  return `${env.apiUrl.replace(/\/+$/, '')}${AUTH_BASE_PATH}`;
}

export function createAuthClientConfig(env: ApiEnv = getApiEnv()) {
  return {
    baseURL: getAuthBaseURL(env),
    plugins: [
      expoClient({
        scheme: 'sequence',
        storage: secureStoreSessionStorage,
        storagePrefix: AUTH_STORAGE_PREFIX,
      }),
    ],
  };
}

export const authClient = createAuthClient(createAuthClientConfig());

export const { useSession, signIn, signUp, signOut, getCookie } = authClient;
