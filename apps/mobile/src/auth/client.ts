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
export async function isSignedOutOnDevice(): Promise<boolean> {
  try {
    const stored = await Promise.all(
      AUTH_SECURE_STORE_KEYS.map((key) => SecureStore.getItemAsync(key)),
    );
    if (authClient.$store.atoms.session?.get().data) return false;
    return stored.every(isEmptyAuthValue);
  } catch {
    return false;
  }
}

export function getAuthBaseURL(env: ApiEnv = getApiEnv()) {
  return `${env.apiUrl.replace(/\/+$/, '')}${AUTH_BASE_PATH}`;
}

// Better Auth gives each refresh its own abort signal. Its delayed sign-out
// notification can cancel a refresh after Expo has already begun saving it.
// Invalidate old responses at sign-out and let started writes finish *before*
// Expo clears storage. A new signed-out refresh never holds up logout.
function guardSessionWrites(plugin: ReturnType<typeof expoClient>) {
  let current = new WeakSet<object>();
  let clearing = false;
  const writes = new Set<Promise<void>>();
  for (const transport of plugin.fetchPlugins) {
    const { init, hooks } = transport;
    const save = hooks.onSuccess;
    transport.init = async (url, options) => {
      const path = new URL(url, options?.baseURL).pathname;
      if (path.endsWith('/get-session')) {
        if (clearing) throw new Error('Logging out');
        const signal = options?.signal ?? new AbortController().signal;
        current.add(signal);
        return init(url, { ...options, signal });
      }
      if (!path.endsWith('/sign-out')) return init(url, options);
      clearing = true;
      current = new WeakSet();
      try {
        await Promise.allSettled(writes);
        return await init(url, options);
      } finally {
        clearing = false;
      }
    };
    hooks.onSuccess = async (context) => {
      const { url, signal } = context.request;
      if (!new URL(url).pathname.endsWith('/get-session')) return save(context);
      if (!current.has(signal) || signal.aborted)
        throw new Error('Stale session refresh');
      const write = save(context);
      writes.add(write);
      try {
        await write;
        if (!current.has(signal)) throw new Error('Stale session refresh');
      } finally {
        writes.delete(write);
      }
    };
  }
  return plugin;
}

export function createAuthClientConfig(env: ApiEnv = getApiEnv()) {
  return {
    baseURL: getAuthBaseURL(env),
    plugins: [
      guardSessionWrites(
        expoClient({
          scheme: 'sequence',
          storage: secureStoreSessionStorage,
          storagePrefix: AUTH_STORAGE_PREFIX,
        }),
      ),
    ],
  };
}

export const authClient = createAuthClient(createAuthClientConfig());

export const { useSession, signIn, signUp, signOut, getCookie } = authClient;
