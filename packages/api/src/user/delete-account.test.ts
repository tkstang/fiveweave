import { eq, sql } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { appRouter } from '../app-router.ts';
import {
  account,
  gameEvents,
  gamePlayers,
  games,
  session,
  user,
  verification,
} from '../db/schema/index.ts';
import { PresenceTracker, setPresenceHook } from '../game/presence.ts';
import { appendEvents } from '../game/state-mapping.ts';
import { TimerService } from '../game/TimerService.ts';
import { buildServer } from '../server.ts';
import { rooms } from '../shared/realtime/rooms.ts';
import { createHarness, type Harness } from '../test/harness.ts';
import { createAuth } from './auth.ts';
import { resolveAuthCookieAttributes } from './cookie-attributes.ts';

const owner = {
  name: 'Former player',
  email: 'former@example.com',
  password: 'former-password',
};
const other = {
  name: 'Still playing',
  email: 'other@example.com',
  password: 'other-password',
};
const confirm = { confirm: true, password: owner.password };

describe.skipIf(!process.env.DATABASE_URL_TEST)('account deletion', () => {
  let h: Harness;
  let alice: Awaited<ReturnType<Harness['signUp']>>;
  let bob: typeof alice;
  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await h.reset();
    alice = await h.signUp(owner);
    bob = await h.signUp(other);
  });

  function remove(cookie = alice.cookie, body: object = confirm) {
    return fetch(h.baseUrl + '/api/auth/account/delete', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function shared(host = alice, guest = bob, playerCount: 2 | 3 = 2) {
    const game = await h
      .caller(host.cookie)
      .game.create({ playerCount, mode: 'tap', timerSeconds: 60 });
    await h.caller(guest.cookie).game.join({ inviteCode: game.inviteCode });
    return game;
  }

  it('requires confirmation and the current session owner’s password, even on a fresh session', async () => {
    expect((await remove('')).status).toBe(401);
    expect(
      (await remove(alice.cookie, { password: owner.password })).status,
    ).toBe(400);
    expect((await remove(alice.cookie, { confirm: true })).status).toBe(400);
    expect((await remove(bob.cookie, confirm)).status).toBe(400);
    expect(
      (
        await remove(bob.cookie, {
          confirm: true,
          password: other.password,
          userId: alice.userId,
        })
      ).status,
    ).toBe(400);
    expect(await h.db.select().from(user)).toHaveLength(2);
  });

  it('shares the Fastify sign-in IP limit', async () => {
    const server = await buildServer({
      env: h.env,
      db: h.db,
      logger: false,
      authRateLimitMax: 1,
    });
    try {
      const first = await server.inject({
        method: 'POST',
        url: '/api/auth/sign-in/email',
        payload: { email: other.email, password: other.password },
      });
      expect(first.statusCode).toBe(200);
      const response = await server.inject({
        method: 'POST',
        url: '/api/auth/account/delete',
        headers: { cookie: alice.cookie },
        payload: confirm,
      });
      expect(response.statusCode).toBe(429);
    } finally {
      await server.close();
    }
  });

  it('revokes both cached sessions, erases credentials and verification, and leaves a new signup untouched on retry', async () => {
    const login = await fetch(h.baseUrl + '/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: owner.email, password: owner.password }),
    });
    const second = login.headers.get('set-cookie')!.split(';')[0]!;
    expect(second).not.toEqual(alice.cookie);
    for (const cookie of [alice.cookie, second])
      expect((await h.query('health.me', undefined, cookie)).ok).toBe(true);
    await h.db.insert(verification).values({
      id: 'reset',
      identifier: 'reset-password:test',
      value: alice.userId,
      expiresAt: new Date(),
    });
    await h.db.insert(verification).values([
      {
        id: 'pending',
        identifier: 'auth-state:test',
        value: JSON.stringify({
          link: { userId: alice.userId, email: owner.email },
        }),
        expiresAt: new Date(Date.now() + 60000),
      },
      {
        id: 'other',
        identifier: 'auth-state:other',
        value: JSON.stringify({
          link: { userId: bob.userId, email: other.email },
        }),
        expiresAt: new Date(Date.now() + 60000),
      },
    ]);
    const response = await remove();
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toMatch(
      /session_token=;.*Max-Age=0/i,
    );
    const guestCookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith('sequence_guest='));
    const attributes = resolveAuthCookieAttributes(h.env);
    expect(guestCookie).toMatch(/^sequence_guest=;.*Max-Age=0/i);
    expect(guestCookie?.toLowerCase()).toContain(
      `samesite=${attributes.sameSite}`,
    );
    expect(guestCookie?.includes('Secure')).toBe(attributes.secure);
    for (const cookie of [alice.cookie, second])
      expect(await h.query('health.me', undefined, cookie)).toMatchObject({
        ok: false,
        code: 'UNAUTHORIZED',
      });
    expect(await h.db.select().from(account)).toMatchObject([
      { userId: bob.userId },
    ]);
    expect(await h.db.select().from(session)).toMatchObject([
      { userId: bob.userId },
    ]);
    expect(await h.db.select().from(verification)).toMatchObject([
      { id: 'other' },
    ]);
    const replacement = await h.signUp(owner);
    expect(replacement.userId).not.toEqual(alice.userId);
    expect((await remove()).status).toBe(401);
    expect((await h.query('health.me', undefined, replacement.cookie)).ok).toBe(
      true,
    );
  });

  it('rejects a new call on a WebSocket opened before deletion', async () => {
    // Keep the upgrade identity fixed across calls, as the WS adapter does.
    const socket = appRouter.createCaller({
      user: { id: alice.userId, name: owner.name, email: owner.email },
      guest: null,
      headers: new Headers({ cookie: alice.cookie, upgrade: 'websocket' }),
      db: h.db,
      auth: createAuth(h.db, h.env),
      ip: '127.0.0.1',
      guestSecret: h.env.BETTER_AUTH_SECRET,
      guestCookieAttributes: '',
      setCookie: () => {},
    });
    expect((await socket.health.me()).user.id).toBe(alice.userId);
    expect((await remove()).status).toBe(200);
    await expect(socket.health.me()).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('requires a recent session when only a social login is linked', async () => {
    await h.db
      .update(account)
      .set({ providerId: 'google', password: null })
      .where(eq(account.userId, alice.userId));
    await h.db
      .update(session)
      .set({ createdAt: new Date(0) })
      .where(eq(session.userId, alice.userId));
    expect((await remove(alice.cookie, { confirm: true })).status).toBe(403);
    await h.db
      .update(session)
      .set({ createdAt: new Date() })
      .where(eq(session.userId, alice.userId));
    expect((await remove(alice.cookie, { confirm: true })).status).toBe(200);
  });

  it('closes hosted lobbies, broadcasts released seats, and erases names even after an earlier kick', async () => {
    const hosted = await shared();
    const joined = await shared(bob, alice);
    const prior = await shared(bob, alice);
    const survivor = h.caller(bob.cookie);
    await survivor.game.kick({ gameId: prior.gameId, targetSeat: 1 });
    expect(
      await h.db
        .select()
        .from(gameEvents)
        .where(eq(gameEvents.gameId, prior.gameId)),
    ).toContainEqual(
      expect.objectContaining({
        type: 'PlayerJoined',
        payload: expect.objectContaining({ name: 'Player' }),
      }),
    );
    const closed = (await survivor.game.onGameEvent({ gameId: hosted.gameId }))[
      Symbol.asyncIterator
    ]();
    const live = (await survivor.game.onGameEvent({ gameId: joined.gameId }))[
      Symbol.asyncIterator
    ]();
    await closed.next();
    await live.next();
    expect((await remove()).status).toBe(200);
    await expect(closed.next()).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect((await live.next()).value).toHaveProperty(
      '1.event',
      expect.objectContaining({
        type: 'PlayerKicked',
        payload: expect.objectContaining({ seat: 1, team: 2 }),
      }),
    );
    await live.return?.();
    await expect(
      survivor.game.start({ gameId: joined.gameId }),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: 'lobby not full: 1/2',
    });
    expect(
      await h.db.select().from(games).where(eq(games.id, hosted.gameId)),
    ).toEqual([]);
    expect(JSON.stringify(await h.db.select().from(gameEvents))).not.toContain(
      owner.name,
    );
    expect(
      await h
        .caller()
        .game.join({ inviteCode: joined.inviteCode, guestName: 'Replacement' }),
    ).toMatchObject({ seat: 1, team: 2 });
  });

  it('leaves superseded joins in reused seats and unrelated games untouched', async () => {
    const host = h.caller(bob.cookie);
    const create = () => host.game.create({ playerCount: 2, mode: 'tap' });
    const reused = await create();
    const unrelated = await create();
    for (const { gameId } of [reused, unrelated]) {
      // Older kicks did not scrub the name or record a user ID.
      await h.db.transaction((tx) =>
        appendEvents(tx, gameId, [
          {
            type: 'PlayerJoined',
            seat: 1,
            team: 2,
            name: 'Previous occupant',
            isGuest: false,
          },
          { type: 'PlayerKicked', seat: 1, team: 2 },
        ]),
      );
    }
    await h.caller(alice.cookie).game.join({ inviteCode: reused.inviteCode });
    expect((await remove()).status).toBe(200);
    for (const { gameId } of [reused, unrelated]) {
      const log = await h.db
        .select()
        .from(gameEvents)
        .where(eq(gameEvents.gameId, gameId))
        .orderBy(gameEvents.seq);
      const names = log
        .filter((e) => e.type === 'PlayerJoined')
        .map((e) => (e.payload as { name: string }).name);
      expect(names).toEqual(
        gameId === reused.gameId
          ? ['Previous occupant', 'Player']
          : ['Previous occupant'],
      );
    }
  });

  it('rejects a subscription when the seat was removed before the generator started', async () => {
    const { gameId } = await shared();
    const stream = (await h.caller(bob.cookie).game.onGameEvent({ gameId }))[
      Symbol.asyncIterator
    ]();
    await h.caller(alice.cookie).game.kick({ gameId, targetSeat: 1 });
    await expect(stream.next()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('handles a failed disconnect once without masking stream revocation', async () => {
    const { gameId } = await shared(bob, alice);
    const stream = (await h.caller(alice.cookie).game.onGameEvent({ gameId }))[
      Symbol.asyncIterator
    ]();
    const onDisconnect = vi
      .fn()
      .mockRejectedValue(new Error('disconnect failed'));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setPresenceHook({ onConnect: () => {}, onDisconnect });
    try {
      await stream.next();
      expect((await remove()).status).toBe(200);
      await expect(stream.next()).rejects.toMatchObject({ code: 'FORBIDDEN' });
      expect(onDisconnect).toHaveBeenCalledTimes(1);
      expect(warning).toHaveBeenCalledWith(
        'Failed to update game presence on disconnect',
      );
    } finally {
      warning.mockRestore();
      setPresenceHook(null);
      await stream.return?.();
    }
  });

  it('does not count a guest named Deleted player as an anonymized account in rematches', async () => {
    const host = h.caller(bob.cookie);
    const first = await host.game.create({ playerCount: 2, mode: 'tap' });
    await h
      .caller()
      .game.join({ inviteCode: first.inviteCode, guestName: 'Deleted player' });
    async function finish(gameId: string) {
      const { version } = await host.game.start({ gameId });
      await host.game.concede({ gameId, version });
    }
    await finish(first.gameId);
    const second = await host.game.rematch({ gameId: first.gameId });
    await finish(second.gameId);
    expect(await host.history.headToHead()).toEqual([]);
    await expect(
      host.game.rematch({ gameId: second.gameId }),
    ).resolves.toMatchObject({ status: 'lobby' });
  });

  it('ends a kicked stream before a replacement receives cards for that seat', async () => {
    const { gameId, inviteCode } = await shared();
    const host = h.caller(alice.cookie);
    const stream = (await h.caller(bob.cookie).game.onGameEvent({ gameId }))[
      Symbol.asyncIterator
    ]();
    const onDisconnect = vi.fn();
    setPresenceHook({ onConnect: () => {}, onDisconnect });
    try {
      expect((await stream.next()).value).toHaveProperty('1.kind', 'snapshot');
      await host.game.kick({ gameId, targetSeat: 1 });
      const replacement = await h
        .caller()
        .game.join({ inviteCode, guestName: 'New player' });
      expect(replacement.seat).toBe(1);
      await host.game.start({ gameId });
      expect((await stream.next()).value).toHaveProperty(
        '1.event.type',
        'PlayerKicked',
      );
      expect((await stream.next()).done).toBe(true);
      expect(onDisconnect).toHaveBeenCalledWith(gameId, 1, true);
    } finally {
      setPresenceHook(null);
      await stream.return?.();
    }
  });

  it('disconnects a surviving guest seat normally when its signed-in session is revoked', async () => {
    const host = h.caller(bob.cookie);
    const { gameId, inviteCode } = await host.game.create({
      playerCount: 2,
      mode: 'tap',
    });
    const guest = await h
      .caller()
      .game.join({ inviteCode, guestName: 'Guest', returnGuestToken: true });
    await host.game.start({ gameId });
    const mixed = h.caller(
      `${alice.cookie}; ${h.guestCookie(guest.guestToken!)}`,
    );
    const stream = (await mixed.game.onGameEvent({ gameId }))[
      Symbol.asyncIterator
    ]();
    const presence = new PresenceTracker({
      db: h.db,
      rooms,
      timers: new TimerService(h.db),
    });
    let disconnected: Promise<void> | undefined;
    setPresenceHook({
      onConnect: presence.markConnected.bind(presence),
      onDisconnect: (...args) => {
        disconnected = presence.markDisconnected(...args);
        return disconnected;
      },
    });
    try {
      await stream.next();
      expect(presence.connectedSeats(gameId)).toEqual([guest.seat]);
      expect((await remove()).status).toBe(200);
      await expect(stream.next()).rejects.toMatchObject({ code: 'FORBIDDEN' });
      await disconnected;
      expect(presence.connectedSeats(gameId)).toEqual([]);
      expect(
        await h.db
          .select()
          .from(gamePlayers)
          .where(eq(gamePlayers.gameId, gameId)),
      ).toContainEqual(
        expect.objectContaining({
          seat: guest.seat,
          guestName: 'Guest',
          connected: false,
        }),
      );
      expect(
        await h.db.select().from(games).where(eq(games.id, gameId)),
      ).toMatchObject([{ status: 'frozen', winnerTeam: null }]);
    } finally {
      setPresenceHook(null);
      await stream.return?.();
    }
  });

  it('concedes a live game, closes the deleted stream, and preserves anonymous finished results and head-to-head totals', async () => {
    const a = h.caller(alice.cookie);
    const b = h.caller(bob.cookie);
    const previous = await shared(bob, alice);
    const start = await b.game.start({ gameId: previous.gameId });
    await b.game.concede({ gameId: previous.gameId, version: start.version });
    const { gameId } = await shared();
    await a.game.start({ gameId });
    const removed = (await a.game.onGameEvent({ gameId }))[
      Symbol.asyncIterator
    ]();
    const live = (await b.game.onGameEvent({ gameId }))[Symbol.asyncIterator]();
    await removed.next();
    await live.next();
    expect((await remove()).status).toBe(200);
    await expect(removed.next()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    for (const type of ['PlayerAnonymized', 'GameConceded', 'GameWon'])
      expect((await live.next()).value).toHaveProperty('1.event.type', type);
    await live.return?.();
    expect(await b.history.myRecord()).toEqual({
      wins: 1,
      losses: 1,
      total: 2,
    });
    expect(await b.history.headToHead()).toEqual([
      {
        opponentId: 'deleted',
        opponentName: 'Deleted player',
        wins: 1,
        losses: 1,
        games: 2,
      },
    ]);
    expect((await b.history.myGames({})).items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ gameId, result: 'win' }),
        expect.objectContaining({ gameId: previous.gameId, result: 'loss' }),
      ]),
    );
    expect((await b.game.myGames()).recents.map((g) => g.opponents)).toEqual([
      ['Deleted player'],
      ['Deleted player'],
    ]);
    await expect(b.game.rematch({ gameId })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
    const retained = JSON.stringify([
      await h.db.select().from(games),
      await h.db.select().from(gamePlayers),
      await h.db.select().from(gameEvents),
    ]);
    for (const value of [owner.name, owner.email, alice.userId])
      expect(retained).not.toContain(value);
  });

  it('counts one 2v2 win after both opposing accounts are deleted', async () => {
    const host = h.caller(bob.cookie);
    const second = await h.signUp({
      ...owner,
      email: 'second@example.com',
      name: 'Second opponent',
    });
    const { gameId, inviteCode } = await host.game.create({
      playerCount: 4,
      mode: 'tap',
    });
    await h.caller(alice.cookie).game.join({ inviteCode });
    const teammate = await h.signUp({
      ...other,
      email: 'teammate@example.com',
      name: 'Teammate',
    });
    await h.caller(teammate.cookie).game.join({ inviteCode });
    await h.caller(second.cookie).game.join({ inviteCode });
    await host.game.start({ gameId });
    expect((await remove()).status).toBe(200);
    expect((await remove(second.cookie)).status).toBe(200);

    expect(await host.history.headToHead()).toEqual([
      {
        opponentId: 'deleted',
        opponentName: 'Deleted player',
        games: 1,
        wins: 1,
        losses: 0,
      },
    ]);
  });

  it('records no winner when a player leaves a three-team game', async () => {
    const { gameId, inviteCode } = await shared(bob, alice, 3);
    await h.caller().game.join({ inviteCode, guestName: 'Third' });
    const b = h.caller(bob.cookie);
    await b.game.setTeam({ gameId, targetSeat: 2, team: 3 });
    await b.game.start({ gameId });
    expect((await remove()).status).toBe(200);
    expect((await b.history.myGames({})).items).toMatchObject([
      { gameId, winnerTeam: null, endReason: 'concede', result: 'none' },
    ]);
    expect(await b.history.myRecord()).toMatchObject({ total: 0 });
  });

  it('expires frozen, saved and local games without leaving unresumable rows or awarding points', async () => {
    const a = h.caller(alice.cookie);
    const saved = await shared();
    const { version } = await a.game.start({ gameId: saved.gameId });
    await a.game.saveAndExit({ gameId: saved.gameId, version });
    const frozen = await shared(bob, alice);
    await h.caller(bob.cookie).game.start({ gameId: frozen.gameId });
    await h.db
      .update(games)
      .set({ status: 'frozen' })
      .where(eq(games.id, frozen.gameId));
    await a.game.create({
      mode: 'tap',
      local: true,
      playerCount: 2,
      opponentName: 'Local friend',
    });
    expect((await remove()).status).toBe(200);
    expect(await h.db.select().from(games)).toEqual([]);
    expect(await h.db.select().from(gamePlayers)).toEqual([]);
    expect(await h.db.select().from(gameEvents)).toEqual([]);
  });

  it('rolls back game and credential writes if the final user delete fails', async () => {
    const { gameId } = await shared();
    const a = h.caller(alice.cookie);
    await a.game.start({ gameId });
    await h.db.execute(
      sql`create function refuse_deletion() returns trigger language plpgsql as $$ begin raise exception 'test rollback'; end; $$`,
    );
    try {
      await h.db.execute(
        sql`create trigger refuse_deletion before delete on "user" for each row execute function refuse_deletion()`,
      );
      expect((await remove()).status).toBe(500);
      expect(await h.db.select().from(games)).toMatchObject([
        { status: 'active', createdBy: alice.userId },
      ]);
      expect(
        await h.db
          .select()
          .from(gamePlayers)
          .where(eq(gamePlayers.userId, alice.userId)),
      ).toHaveLength(1);
      expect((await a.health.me()).user.id).toBe(alice.userId);
    } finally {
      await h.db.execute(sql`drop function refuse_deletion() cascade`);
    }
    expect((await remove()).status).toBe(200);
  });
});
