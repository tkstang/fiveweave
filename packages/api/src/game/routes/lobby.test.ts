import { randomUUID } from 'node:crypto';

import { and, eq, sql } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { gameEvents, gamePlayers, games, user } from '../../db/schema/index.ts';
import { rooms } from '../../shared/realtime/rooms.ts';
import { createHarness, type Harness } from '../../test/harness.ts';
import type { Tx } from '../state-mapping.ts';

const hasTestDb = Boolean(process.env.DATABASE_URL_TEST);
const describeIntegration = hasTestDb ? describe : describe.skip;

// Wait for the real request to reach this transaction's row lock before
// committing. Starting two promises alone can accidentally run them in series.
async function waitForBlockedRequest(tx: Tx) {
  await vi.waitFor(
    async () => {
      const waiting = await tx.execute(sql`
        select 1 from pg_locks
        where not granted and pg_backend_pid() = any(pg_blocking_pids(pid))
        limit 1
      `);
      expect(waiting).toHaveLength(1);
    },
    { timeout: 3000 },
  );
}

describeIntegration('lobby operations (integration)', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await createHarness();
  });
  afterAll(async () => {
    await h.close();
  });
  beforeEach(async () => {
    await h.reset();
  });

  async function signUp(label: string) {
    return h.signUp({
      email: `${label}-${randomUUID()}@example.com`,
      password: 'supersecret123',
      name: label,
    });
  }

  /** Create a 4p game and have `joiners` join; returns ids + cookies. */
  async function lobbyWithJoiners(joinerLabels: string[]) {
    const creator = await signUp('Creator');
    const created = await h.mutate(
      'game.create',
      { playerCount: 4, mode: 'tap' },
      creator.cookie,
    );
    if (!created.ok) throw new Error('create failed');
    const { gameId, inviteCode } = created.data as {
      gameId: string;
      inviteCode: string;
    };
    const joiners = [];
    for (const label of joinerLabels) {
      const u = await signUp(label);
      const res = await h.mutate('game.join', { inviteCode }, u.cookie);
      if (!res.ok) throw new Error('join failed');
      joiners.push({ ...u, ...(res.data as { seat: number }) });
    }
    return { creator, gameId, inviteCode, joiners };
  }

  async function fullLobby(playerCount: 2 | 3 | 4 | 6) {
    const creator = await signUp('Creator');
    const created = await h.mutate(
      'game.create',
      { playerCount, mode: 'tap' },
      creator.cookie,
    );
    if (!created.ok) throw new Error('create failed');
    const { gameId, inviteCode } = created.data as {
      gameId: string;
      inviteCode: string;
    };
    for (let seat = 1; seat < playerCount; seat++) {
      const u = await signUp(`P${seat}`);
      const res = await h.mutate('game.join', { inviteCode }, u.cookie);
      if (!res.ok) throw new Error('join failed');
    }
    return { creator, gameId };
  }

  it('a player sets their own team (self-sort)', async () => {
    const { gameId, joiners } = await lobbyWithJoiners(['Bob']);
    const bob = joiners[0]!;
    const res = await h.mutate(
      'game.setTeam',
      { gameId, targetSeat: bob.seat, team: 1 },
      bob.cookie,
    );
    expect(res.ok).toBe(true);
    const [row] = await h.db
      .select()
      .from(gamePlayers)
      .where(eq(gamePlayers.gameId, gameId));
    expect(
      (
        await h.db
          .select()
          .from(gamePlayers)
          .where(eq(gamePlayers.gameId, gameId))
      ).find((p) => p.seat === bob.seat)?.team,
    ).toBe(1);
    expect(row).toBeTruthy();
  });

  it('the creator may move another player', async () => {
    const { creator, gameId, joiners } = await lobbyWithJoiners(['Bob']);
    const res = await h.mutate(
      'game.setTeam',
      { gameId, targetSeat: joiners[0]!.seat, team: 1 },
      creator.cookie,
    );
    expect(res.ok).toBe(true);
  });

  it('a non-creator moving another seat is FORBIDDEN', async () => {
    const { gameId, joiners } = await lobbyWithJoiners(['Bob', 'Carol']);
    const bob = joiners[0]!;
    const carol = joiners[1]!;
    const res = await h.mutate(
      'game.setTeam',
      { gameId, targetSeat: carol.seat, team: 1 },
      bob.cookie,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('FORBIDDEN');
  });

  it('the creator can kick a player; a non-creator cannot', async () => {
    const { creator, gameId, joiners } = await lobbyWithJoiners([
      'Bob',
      'Carol',
    ]);
    const bob = joiners[0]!;
    const carol = joiners[1]!;

    // Non-creator kick → FORBIDDEN.
    const denied = await h.mutate(
      'game.kick',
      { gameId, targetSeat: carol.seat },
      bob.cookie,
    );
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.code).toBe('FORBIDDEN');

    // Creator kick → seat freed.
    const ok = await h.mutate(
      'game.kick',
      { gameId, targetSeat: carol.seat },
      creator.cookie,
    );
    expect(ok.ok).toBe(true);
    const remaining = await h.db
      .select()
      .from(gamePlayers)
      .where(eq(gamePlayers.gameId, gameId));
    expect(remaining.find((p) => p.seat === carol.seat)).toBeUndefined();
  });

  it('the creator cannot kick themselves', async () => {
    const { creator, gameId } = await lobbyWithJoiners([]);
    const res = await h.mutate(
      'game.kick',
      { gameId, targetSeat: 0 },
      creator.cookie,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('BAD_REQUEST');
  });

  it('randomize assigns even, seat-alternating teams (creator only)', async () => {
    const { creator, gameId } = await lobbyWithJoiners([
      'Bob',
      'Carol',
      'Dave',
    ]);
    const res = await h.mutate(
      'game.randomizeTeams',
      { gameId },
      creator.cookie,
    );
    expect(res.ok).toBe(true);

    const players = await h.db
      .select()
      .from(gamePlayers)
      .where(eq(gamePlayers.gameId, gameId))
      .orderBy(gamePlayers.seat);
    expect(players).toHaveLength(4);
    // 4p → 2 teams of 2, alternating by seat.
    const teams = players.map((p) => p.team);
    expect(new Set(teams).size).toBe(2);
    for (let i = 1; i < teams.length; i++) {
      expect(teams[i]).not.toBe(teams[i - 1]);
    }
  });

  it('randomize keeps a 6-player web lobby startable as 3 teams of 2', async () => {
    const { creator, gameId } = await fullLobby(6);
    const randomized = await h.mutate(
      'game.randomizeTeams',
      { gameId },
      creator.cookie,
    );
    expect(randomized.ok).toBe(true);

    const players = await h.db
      .select()
      .from(gamePlayers)
      .where(eq(gamePlayers.gameId, gameId))
      .orderBy(gamePlayers.seat);
    const teams = players.map((p) => p.team);
    expect(new Set(teams).size).toBe(3);
    for (const team of [1, 2, 3]) {
      expect(teams.filter((candidate) => candidate === team)).toHaveLength(2);
    }
    for (let i = 1; i < teams.length; i++) {
      expect(teams[i]).not.toBe(teams[i - 1]);
    }

    const started = await h.mutate('game.start', { gameId }, creator.cookie);
    expect(started.ok).toBe(true);
  });

  it('cannot join with an identity deleted while the join waits', async () => {
    const { gameId, inviteCode } = await lobbyWithJoiners([]);
    const joining = await signUp('Joining');
    const { request: join } = await h.db.transaction(async (tx) => {
      // This uncommitted deletion is still invisible to session lookup.
      await tx.delete(user).where(eq(user.id, joining.userId));
      const request = h.mutate('game.join', { inviteCode }, joining.cookie);
      await waitForBlockedRequest(tx);
      return { request };
    });
    expect(await join).toMatchObject({ ok: false, code: 'UNAUTHORIZED' });
    expect(
      await h.db
        .select({ seat: gamePlayers.seat })
        .from(gamePlayers)
        .where(eq(gamePlayers.gameId, gameId)),
    ).toEqual([{ seat: 0 }]);
  });

  it('rejects a rematch if the locked game contains an unlocked account', async () => {
    const { gameId, creator } = await fullLobby(2);
    const replacement = await signUp('Replacement');
    const host = h.caller(creator.cookie);
    const { version } = await host.game.start({ gameId });
    await host.game.concede({ gameId, version });

    const { request: rematch } = await h.db.transaction(async (tx) => {
      await tx
        .select()
        .from(user)
        .where(eq(user.id, creator.userId))
        .for('update');
      const request = h.mutate('game.rematch', { gameId }, creator.cookie);
      await waitForBlockedRequest(tx);
      await tx
        .update(gamePlayers)
        .set({ userId: replacement.userId })
        .where(and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.seat, 1)));
      return { request };
    });
    expect(await rematch).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(
      await h.db.select().from(games).where(eq(games.rematchOf, gameId)),
    ).toEqual([]);
  });

  it('checks the roster after a concurrent seat removal commits', async () => {
    const { gameId, creator } = await fullLobby(2);
    const { request: start } = await h.db.transaction(async (tx) => {
      await tx.select().from(games).where(eq(games.id, gameId)).for('update');
      const request = h.mutate('game.start', { gameId }, creator.cookie);
      await waitForBlockedRequest(tx);
      await tx
        .delete(gamePlayers)
        .where(and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.seat, 1)));
      return { request };
    });
    expect(await start).toMatchObject({
      ok: false,
      code: 'BAD_REQUEST',
      message: 'lobby not full: 1/2',
    });
  });

  it.each(['game.setTeam', 'game.randomizeTeams'])(
    '%s racing the deal either commits before it or reports a conflict',
    async (route) => {
      const { creator, gameId } = await fullLobby(2);
      // Keep the initial teams legal whichever transaction wins the lock.
      const input =
        route === 'game.setTeam'
          ? { gameId, targetSeat: 1, team: 2 }
          : { gameId };
      const [change, start] = await Promise.all([
        h.mutate(route, input, creator.cookie),
        h.mutate('game.start', { gameId }, creator.cookie),
      ]);
      expect(start.ok).toBe(true);
      if (!change.ok) expect(change.code).toBe('CONFLICT');

      const events = await h.db
        .select({ type: gameEvents.type })
        .from(gameEvents)
        .where(eq(gameEvents.gameId, gameId))
        .orderBy(gameEvents.seq);
      const types = events.map((event) => event.type);
      expect(types).toContain('GameStarted');
      expect(types.includes('TeamChanged')).toBe(change.ok);
      expect(types.lastIndexOf('TeamChanged')).toBeLessThan(
        types.indexOf('GameStarted'),
      );
    },
  );

  it('non-creator randomize is FORBIDDEN', async () => {
    const { gameId, joiners } = await lobbyWithJoiners(['Bob']);
    const res = await h.mutate(
      'game.randomizeTeams',
      { gameId },
      joiners[0]!.cookie,
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('FORBIDDEN');
  });

  it('lobby ops emit events (PlayerJoined on join, TeamChanged on setTeam)', async () => {
    const { gameId, joiners } = await lobbyWithJoiners(['Bob']);
    await h.mutate(
      'game.setTeam',
      { gameId, targetSeat: joiners[0]!.seat, team: 1 },
      joiners[0]!.cookie,
    );
    const events = await h.db
      .select()
      .from(gameEvents)
      .where(eq(gameEvents.gameId, gameId))
      .orderBy(gameEvents.seq);
    const types = events.map((e) => e.type);
    expect(types).toContain('PlayerJoined');
    expect(types).toContain('TeamChanged');
  });

  it('publishes lobby events live to current room subscribers', async () => {
    const { gameId, joiners } = await lobbyWithJoiners(['Bob']);
    const { sub, unsubscribe } = rooms.subscribe(gameId);

    await h.mutate(
      'game.setTeam',
      { gameId, targetSeat: joiners[0]!.seat, team: 1 },
      joiners[0]!.cookie,
    );

    const event = await Promise.race([
      sub.next(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('room timeout')), 5000),
      ),
    ]);
    unsubscribe();

    expect(event?.type).toBe('TeamChanged');
    expect(event?.payload).toMatchObject({
      type: 'TeamChanged',
      seat: joiners[0]!.seat,
      team: 1,
    });
  });
});
