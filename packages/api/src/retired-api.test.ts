import type { AddressInfo } from 'node:net';

import fastifyWebsocket from '@fastify/websocket';
import { fastifyTRPCPlugin } from '@trpc/server/adapters/fastify';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, expect, it } from 'vitest';

import { appRouter } from './app-router.ts';
import type { Database } from './db/client.ts';
import { parseEnv } from './env.ts';
import { buildServer } from './server.ts';
import type { Context } from './trpc.ts';

const WEB_ORIGIN = 'http://localhost:3000';
const UPDATE_NOTICE = {
  message:
    'The game has been updated. Reload this page, or update the app, to keep playing.',
  // Earlier iPhone builds delete the guest's seat on NOT_FOUND.
  data: { code: 'PRECONDITION_FAILED' },
};

let app: FastifyInstance | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function listen(server: FastifyInstance): Promise<string> {
  app = server;
  await server.listen({ port: 0, host: '127.0.0.1' });
  return `127.0.0.1:${(server.server.address() as AddressInfo).port}`;
}

/** The production server. Its only query here is the empty timer reload. */
async function currentServer(): Promise<string> {
  const db = {
    select: () => ({ from: () => ({ where: async () => [] }) }),
  } as unknown as Database;
  const env = parseEnv({
    DATABASE_URL: 'postgresql://unused:unused@localhost:1/unused',
    BETTER_AUTH_SECRET: 'a-very-secret-value-at-least-32-chars',
    WEB_ORIGIN,
    NODE_ENV: 'test',
  } as NodeJS.ProcessEnv);
  return listen(await buildServer({ env, db, logger: false }));
}

/** Send one tRPC message over a socket; null when the socket is refused. */
function ask(url: string, method: string, path: string): Promise<unknown> {
  return new Promise((resolve) => {
    const socket = new WebSocket(url);
    socket.addEventListener('open', () =>
      socket.send(JSON.stringify({ id: 1, method, params: { path } })),
    );
    socket.addEventListener('message', ({ data }) => {
      resolve(JSON.parse(String(data)));
      socket.close();
    });
    socket.addEventListener('error', () => resolve(null));
    socket.addEventListener('close', () => resolve(null));
  });
}

it('serves current clients over HTTP and WebSocket', async () => {
  const host = await currentServer();

  const response = await fetch(`http://${host}/trpc-v2/health.ping`);
  expect(await response.json()).toEqual({ result: { data: { pong: true } } });
  expect(
    await ask(`ws://${host}/trpc-v2`, 'query', 'health.ping'),
  ).toMatchObject({ id: 1, result: { data: { pong: true } } });
});

it('tells old clients to update instead of letting them play or subscribe', async () => {
  const host = await currentServer();

  const move = await fetch(`http://${host}/trpc/game.makeMove`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: WEB_ORIGIN },
    body: '{}',
  });
  expect(move.status).toBe(412);
  // Without CORS headers a browser would hide the notice from the page.
  expect(move.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
  expect(await move.json()).toMatchObject({ error: UPDATE_NOTICE });

  // The old web client batches, and even public procedures are gone.
  const batch = await fetch(
    `http://${host}/trpc/health.ping,game.preview?batch=1&input={}`,
  );
  expect(await batch.json()).toMatchObject([
    { error: UPDATE_NOTICE },
    { error: UPDATE_NOTICE },
  ]);

  expect(
    await ask(`ws://${host}/trpc`, 'subscription', 'game.onGameEvent'),
  ).toMatchObject({ id: 1, error: UPDATE_NOTICE });
});

it('leaves new clients with no game route on an API that predates the change', async () => {
  // How the API mounted tRPC before this path existed.
  const old = Fastify();
  await old.register(fastifyWebsocket);
  await old.register(fastifyTRPCPlugin, {
    prefix: '/trpc',
    useWSS: true,
    trpcOptions: { router: appRouter, createContext: () => ({}) as Context },
  });
  const host = await listen(old);

  expect(await ask(`ws://${host}/trpc`, 'query', 'health.ping')).toMatchObject({
    result: { data: { pong: true } },
  });
  expect(await ask(`ws://${host}/trpc-v2`, 'query', 'health.ping')).toBeNull();

  const move = await fetch(`http://${host}/trpc-v2/game.makeMove`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  expect(move.status).toBe(404);
  // Clients recognise this reply by its plain-text error.
  expect(await move.json()).toMatchObject({ error: 'Not Found' });
});
