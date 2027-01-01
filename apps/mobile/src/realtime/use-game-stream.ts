import {
  applyStreamItem,
  type GameStreamItem,
  type GameViewState,
} from '@sequence/client-state';
import { useSubscription } from '@trpc/tanstack-react-query';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { useTRPC, useTRPCClient } from '../api/client.ts';
import {
  getActiveGameCookieGameId,
  setActiveGameCookieGameId,
} from '../api/cookies.ts';
import { closeAuthedWebSocketsForCredentialChange } from '../api/ws.ts';
import { removeGuestGame, updateGuestGameStatus } from '../auth/guest-store.ts';
import {
  createRealtimeLifecycle,
  type RealtimeLifecycle,
  type RealtimeResubscribeReason,
  type RealtimeSocketState,
} from './lifecycle.ts';

export type GameStreamConnectionState =
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'error';

type AccessError = 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | null;

type TrackedStreamItem = GameStreamItem | { data: GameStreamItem };

export type UseGameStreamOptions = {
  initialLastEventId?: number | null;
};

function unwrapStreamItem(item: TrackedStreamItem): GameStreamItem {
  return 'data' in item ? item.data : item;
}

function reducer(
  state: GameViewState | null,
  item: GameStreamItem | null,
): GameViewState | null {
  return item ? applyStreamItem(state, item) : null;
}

function getErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = 'data' in error ? error.data : undefined;
  if (typeof data !== 'object' || data === null) return null;
  const code = 'code' in data ? data.code : undefined;
  return typeof code === 'string' ? code : null;
}

export function useGameStream(
  gameId: string,
  options: UseGameStreamOptions = {},
): {
  accessError: AccessError;
  connectionState: GameStreamConnectionState;
  lastEventId: number | null;
  resubscribe: () => void;
  view: GameViewState | null;
} {
  const trpc = useTRPC();
  const trpcClient = useTRPCClient();
  const [view, dispatch] = useReducer(reducer, null);
  const [accessError, setAccessError] = useState<AccessError>(null);
  const streamRevision = useRef(0);
  const invalidateAccessCheck = useCallback(() => ++streamRevision.current, []);
  const triedFreshSocket = useRef(false);
  const initialLastEventId = options.initialLastEventId ?? null;
  const lastEventIdRef = useRef<number | null>(initialLastEventId);
  const socketStateRef = useRef<RealtimeSocketState>('connecting');
  const resubscribeRef = useRef<(reason?: RealtimeResubscribeReason) => void>(
    () => {},
  );
  const [recoveryEventId, setRecoveryEventId] = useState<number | null>(
    initialLastEventId,
  );
  const [connectionState, setConnectionState] =
    useState<GameStreamConnectionState>('connecting');
  const connectionStateRef = useRef<GameStreamConnectionState>(connectionState);
  const lifecycleRef = useRef<RealtimeLifecycle | null>(null);

  lifecycleRef.current ??= createRealtimeLifecycle({
    getSocketState: () => socketStateRef.current,
    onConnectionStateChange: (nextState) => {
      connectionStateRef.current = nextState;
      setConnectionState(nextState);
    },
    onResubscribe: (reason) => resubscribeRef.current(reason),
  });
  const lifecycle = lifecycleRef.current;

  const handleData = useCallback(
    (rawItem: TrackedStreamItem) => {
      const item = unwrapStreamItem(rawItem);

      streamRevision.current++;
      if (item.kind === 'snapshot') triedFreshSocket.current = false;
      setAccessError(null);
      dispatch(item);
      if (item.kind === 'event') {
        lastEventIdRef.current = item.event.seq;
      }
      socketStateRef.current = 'live';
      lifecycle.recordStreamItem();
    },
    [lifecycle],
  );

  useEffect(() => {
    if (!gameId) return;

    const previousGameId = getActiveGameCookieGameId();
    setActiveGameCookieGameId(gameId);
    if (previousGameId !== gameId) {
      closeAuthedWebSocketsForCredentialChange();
    }
    return () => {
      invalidateAccessCheck();
      if (getActiveGameCookieGameId() === gameId) {
        setActiveGameCookieGameId(undefined);
        closeAuthedWebSocketsForCredentialChange();
      }
    };
  }, [gameId, invalidateAccessCheck]);

  const recoverAccess = useCallback(async () => {
    // Discard the previous seat's view and cursor before checking the current
    // credentials. Only a new snapshot can restore the hand.
    dispatch(null);
    lastEventIdRef.current = null;
    const revision = invalidateAccessCheck();
    try {
      await trpcClient.game.access.query({ gameId });
    } catch (error) {
      if (revision !== streamRevision.current) return;
      const code = getErrorCode(error);
      if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
        setAccessError(code);
        await removeGuestGame(gameId);
      } else if (code === 'UNAUTHORIZED') {
        setAccessError(code);
      }
      return;
    }
    if (revision !== streamRevision.current) return;
    // Always discard stale credentials, even when the watchdog will perform
    // the retry. Allow just one immediate reconnect per snapshot.
    closeAuthedWebSocketsForCredentialChange();
    if (triedFreshSocket.current) return;
    triedFreshSocket.current = true;
    resubscribeRef.current();
  }, [gameId, invalidateAccessCheck, trpcClient]);

  const subscription = useSubscription(
    trpc.game.onGameEvent.subscriptionOptions(
      recoveryEventId === null
        ? { gameId }
        : { gameId, lastEventId: recoveryEventId },
      {
        onStarted: () => {
          socketStateRef.current = 'live';
          lifecycle.markLive('subscription-started');
        },
        onData: (item) => handleData(item as TrackedStreamItem),
        onError: (error) => {
          socketStateRef.current = 'errored';
          lifecycle.markError('subscription-error');
          const code = getErrorCode(error);
          if (code === 'NOT_FOUND') {
            // An outstanding access check must not replace this terminal error.
            streamRevision.current++;
            setAccessError(code);
            void removeGuestGame(gameId);
            return;
          }
          if (code === 'FORBIDDEN' || code === 'UNAUTHORIZED') {
            void recoverAccess();
          }
        },
        onConnectionStateChange: (next) => {
          if (next.state === 'connecting') {
            socketStateRef.current = 'connecting';
            if (connectionStateRef.current === 'live') {
              lifecycle.markReconnecting('transport-connecting');
              return;
            }
            lifecycle.markConnecting('transport-connecting');
          }
          if (next.state === 'idle') {
            socketStateRef.current = 'closed';
            lifecycle.markReconnecting('transport-idle');
          }
        },
      },
    ),
  );

  const resubscribe = useCallback(() => {
    const nextEventId = lastEventIdRef.current;
    if (nextEventId === recoveryEventId) {
      subscription.reset();
      return;
    }
    setRecoveryEventId(nextEventId);
  }, [recoveryEventId, subscription]);
  resubscribeRef.current = resubscribe;

  useEffect(() => {
    lifecycle.start();
    return () => lifecycle.stop();
  }, [lifecycle]);

  useEffect(() => {
    if (!view?.status) return;

    if (view.status === 'finished') {
      void removeGuestGame(gameId);
      return;
    }

    void updateGuestGameStatus(gameId, view.status);
  }, [gameId, view?.status]);

  return {
    view,
    accessError,
    connectionState,
    lastEventId: lastEventIdRef.current,
    resubscribe,
  };
}
