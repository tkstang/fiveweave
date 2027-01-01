import type { BetterAuthPlugin } from 'better-auth';
import {
  APIError,
  createAuthEndpoint,
  sensitiveSessionMiddleware,
} from 'better-auth/api';
import { deleteSessionCookie } from 'better-auth/cookies';
import { and, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';

import type { Database } from '../db/client.ts';
import {
  account,
  gamePlayers,
  games,
  session,
  user,
  verification,
} from '../db/schema/index.ts';
import { notifyGameEnded } from '../game/move-engine.ts';
import { publishAppendedEvents } from '../game/publish-events.ts';
import { concedeGame } from '../game/routes/concede.ts';
import {
  anonymizeCurrentJoin,
  removeLobbySeat,
} from '../game/routes/kick-player.ts';
import { appendEvents, type Tx } from '../game/state-mapping.ts';
import { rooms } from '../shared/realtime/rooms.ts';
import { clearSessionUserCache, GUEST_COOKIE_NAME } from '../trpc.ts';

const deletedName = 'Deleted player';

async function removeFromGames(tx: Tx, userId: string) {
  const afterCommit: (() => void)[] = [];
  // The user lock blocks creation, joins and rematches. Re-read membership
  // after locking games since a concurrent kick can free a seat.
  const mine = tx
    .select({ id: gamePlayers.gameId })
    .from(gamePlayers)
    .where(eq(gamePlayers.userId, userId));
  const affected = await tx
    .select({
      id: games.id,
      status: games.status,
      version: games.version,
      local: games.local,
      createdBy: games.createdBy,
    })
    .from(games)
    .where(or(eq(games.createdBy, userId), inArray(games.id, mine)))
    .orderBy(games.id)
    .for('update');

  for (const game of affected) {
    const gameId = game.id;
    const [player] = await tx
      .select()
      .from(gamePlayers)
      .where(
        and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)),
      );
    if (!player && game.createdBy !== userId) continue;
    if (
      game.local ||
      game.status === 'frozen' ||
      game.status === 'saved' ||
      (game.status === 'lobby' && game.createdBy === userId)
    ) {
      await tx.delete(games).where(eq(games.id, gameId));
      afterCommit.push(() => {
        notifyGameEnded(gameId, game.version + 1);
        rooms.revokeGame(gameId);
      });
      continue;
    }
    if (game.createdBy === userId) {
      await tx
        .update(games)
        .set({ createdBy: 'deleted' })
        .where(eq(games.id, gameId));
    }
    if (!player) continue;
    const { seat, team } = player;
    if (game.status === 'lobby') {
      const { appended } = await removeLobbySeat(tx, gameId, seat);
      afterCommit.push(() => publishAppendedEvents(rooms, gameId, appended));
      continue;
    }

    await anonymizeCurrentJoin(tx, gameId, seat, deletedName);
    await tx
      .update(gamePlayers)
      .set({
        userId: null,
        guestName: deletedName,
        guestTokenHash: null,
        connected: false,
        lastSeenAt: null,
        hand: null,
        isCreator: false,
      })
      .where(eq(gamePlayers.id, player.id));
    const changed = await appendEvents(tx, gameId, [
      { type: 'PlayerAnonymized', seat, name: deletedName },
    ]);
    afterCommit.push(() => publishAppendedEvents(rooms, gameId, changed));
    if (game.status === 'active') {
      const { version, appended } = await concedeGame(
        tx,
        gameId,
        game.version,
        team,
      );
      afterCommit.push(() => {
        notifyGameEnded(gameId, version);
        publishAppendedEvents(rooms, gameId, appended, version);
      });
    }
  }
  return afterCommit;
}

// The built-in delete endpoint permits a fresh session instead of a password,
// and its hooks cannot share a transaction with the auth adapter's delete.
export function accountDeletion(db: Database) {
  return {
    id: 'sequence-account',
    // Match Better Auth's sign-in rule in addition to Fastify's auth limit.
    rateLimit: [
      { pathMatcher: (path) => path === '/account/delete', window: 10, max: 3 },
    ],
    endpoints: {
      deleteAccount: createAuthEndpoint(
        '/account/delete',
        {
          method: 'POST',
          use: [sensitiveSessionMiddleware],
          body: z.strictObject({
            confirm: z.literal(true),
            password: z.string().max(128).optional(),
          }),
        },
        async (ctx) => {
          const current = ctx.context.session;
          const id = current.user.id;
          const afterCommit = await db.transaction(async (tx) => {
            const [owner] = await tx
              .select()
              .from(user)
              .where(eq(user.id, id))
              .for('update');
            const [live] = await tx
              .select({ id: session.id })
              .from(session)
              .where(
                and(
                  eq(session.id, current.session.id),
                  eq(session.userId, id),
                  gt(session.expiresAt, new Date()),
                ),
              )
              .for('update');
            if (!owner || !live) throw APIError.fromStatus('UNAUTHORIZED');

            const accounts = await tx
              .select()
              .from(account)
              .where(eq(account.userId, id))
              .for('update');
            const credential = accounts.find(
              (a) => a.providerId === 'credential',
            );
            if (credential) {
              if (
                !credential.password ||
                !ctx.body.password ||
                !(await ctx.context.password.verify({
                  hash: credential.password,
                  password: ctx.body.password,
                }))
              )
                throw APIError.from('BAD_REQUEST', {
                  code: 'INVALID_PASSWORD',
                  message: 'Check your password and try again.',
                });
            } else {
              const age = Date.now() - current.session.createdAt.getTime();
              if (
                !accounts.length ||
                age >= ctx.context.sessionConfig.freshAge * 1000
              ) {
                throw APIError.from('FORBIDDEN', {
                  code: 'SESSION_EXPIRED',
                  message: 'Sign in again before deleting your account.',
                });
              }
            }

            const effects = await removeFromGames(tx, id);
            await tx.delete(verification).where(
              or(
                inArray(verification.identifier, [id, owner.email]),
                inArray(verification.value, [id, owner.email]),
                // Better Auth stores pending provider links as JSON alongside
                // plain-text password reset records.
                sql`case when ${verification.identifier} like 'auth-state:%'
              then ${verification.value}::jsonb #>> '{link,userId}' end = ${id}`,
              ),
            );
            // ON DELETE CASCADE removes all devices and provider credentials.
            await tx.delete(user).where(eq(user.id, id));
            return effects;
          });
          clearSessionUserCache();
          rooms.revokeUser(id);
          for (const effect of afterCommit) effect();
          deleteSessionCookie(ctx);
          ctx.setCookie(GUEST_COOKIE_NAME, '', {
            ...ctx.context.authCookies.sessionToken.attributes,
            maxAge: 0,
          });
          return ctx.json({ success: true });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
