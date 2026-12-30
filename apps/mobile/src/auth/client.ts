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
): Promise<boolean> {
  try {
    const stored = await Promise.all(
      AUTH_SECURE_STORE_KEYS.map((key) => SecureStore.getItemAsync(key)),
    );
    const session = authClient.$store.atoms.session?.get();
    // Only successful sign-out cancels an earlier authenticated refresh.
    // Otherwise keep login blocked until the player can retry safely.
    if (session?.data || (!requestSucceeded && session?.isRefetching)) {
      return false;
    }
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
