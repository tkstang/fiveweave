var mockActiveGameCookieGameId: string | undefined;

jest.mock('./cookies.ts', () => ({
  buildCookieHeader: async () => undefined,
  getActiveGameCookieGameId: () => mockActiveGameCookieGameId,
  setActiveGameCookieGameId: (gameId: string | undefined) => {
    mockActiveGameCookieGameId = gameId;
  },
}));

import type { AppRouter } from '@sequence/api';
import { createTRPCClient } from '@trpc/client';

import { createTRPCLinks, getGameIdForCookieHeader } from './client.ts';
import { setActiveGameCookieGameId } from './cookies.ts';

describe('getGameIdForCookieHeader', () => {
  afterEach(() => {
    setActiveGameCookieGameId(undefined);
  });

  it('reads the game id from a tRPC operation input', () => {
    setActiveGameCookieGameId('fallback-game');

    expect(
      getGameIdForCookieHeader([
        { input: { gameId: 'operation-game', targetSeat: 1 } },
      ]),
    ).toBe('operation-game');
  });

  it('falls back to the active stream game id', () => {
    setActiveGameCookieGameId('active-game');

    expect(
      getGameIdForCookieHeader([{ input: { inviteCode: 'ABC123' } }]),
    ).toBe('active-game');
    expect(mockActiveGameCookieGameId).toBe('active-game');
  });
});

it('explains an update when the API is older than the app', async () => {
  // Fastify's reply for a route it does not have.
  const request = jest.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          message: 'Route not found',
          error: 'Not Found',
          statusCode: 404,
        }),
        { status: 404 },
      ),
  );
  try {
    const client = createTRPCClient<AppRouter>({
      links: createTRPCLinks({
        apiUrl: 'http://localhost:3001',
        wsUrl: 'ws://localhost:3001',
      }),
    });

    await expect(client.game.myGames.query()).rejects.toThrow(
      'The game is being updated. Try again in a few minutes.',
    );
    expect(String(request.mock.calls[0]?.[0])).toMatch(
      'http://localhost:3001/trpc-v2/game.myGames',
    );
  } finally {
    request.mockRestore();
  }
});
