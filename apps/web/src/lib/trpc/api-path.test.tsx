import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import GamePage from '../../app/game/[id]/page.tsx';
import JoinPage from '../../app/join/[code]/page.tsx';
import { TRPCReactProvider } from './provider.tsx';

// The client takes its WebSocket class while loading.
const sockets = vi.hoisted(() => {
  const opened: string[] = [];
  globalThis.WebSocket = class extends EventTarget {
    readyState = 0;
    constructor(url: string) {
      super();
      opened.push(url);
    }
    close() {}
    send() {}
  } as unknown as typeof WebSocket;
  return { opened };
});
vi.mock('../auth-client.ts', () => ({
  useSession: () => ({ data: null, isPending: false }),
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'game-1', code: 'INVITE' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('explains an update when an invite opens before the API is current', async () => {
  // Fastify's reply for a route it does not have.
  const fetchApi = vi.fn(async (_url: string | URL | Request) =>
    Response.json(
      { message: 'Route not found', error: 'Not Found', statusCode: 404 },
      { status: 404 },
    ),
  );
  vi.stubGlobal('fetch', fetchApi);

  render(
    <TRPCReactProvider>
      <JoinPage />
    </TRPCReactProvider>,
  );

  expect(
    await screen.findByText(
      'The game is being updated. Try again in a few minutes.',
      undefined,
      { timeout: 5_000 },
    ),
  ).toBeInTheDocument();
  expect(screen.queryByText('Game not found')).toBeNull();
  expect(String(fetchApi.mock.calls[0]?.[0])).toMatch(
    'http://localhost:3001/trpc-v2/game.preview?',
  );
});

it('opens the game stream on the current API path', async () => {
  render(
    <TRPCReactProvider>
      <GamePage />
    </TRPCReactProvider>,
  );

  await waitFor(() =>
    expect(sockets.opened).toEqual(['ws://localhost:3001/trpc-v2']),
  );
});
