import { TRPCError } from '@trpc/server';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';

import { gameEvents } from '../../db/schema/game-events.ts';
import { gamePlayers } from '../../db/schema/game-players.ts';
import { games } from '../../db/schema/games.ts';
import { rooms } from '../../shared/realtime/rooms.ts';
import { gamePlayerProcedure } from '../../trpc.ts';
import { publishAppendedEvents } from '../publish-events.ts';
import { appendEvents, type Tx } from '../state-mapping.ts';
import { callerIsCreator } from './set-team.ts';

/**
 * `game.kick(gameId, targetSeat)` — creator-only lobby control.
 *
 * Removes a seated player (frees their seat) while in the lobby. The creator
 * cannot kick themselves. Non-creator → FORBIDDEN. Emits `PlayerKicked`.
 */
export const kickPlayerRoute = gamePlayerProcedure
  .input(
    z.object({
      gameId: z.string().uuid(),
      targetSeat: z.number().int().nonnegative(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const result = await ctx.db.transaction(async (tx) => {
      const [game] = await tx
        .select()
        .from(games)
        .where(eq(games.id, input.gameId))
        .limit(1)
        .for('update');
      if (!game) throw new TRPCError({ code: 'NOT_FOUND' });
      if (game.status !== 'lobby') {
        throw new TRPCError({
          code: 'CONFLICT',
          message: 'cannot kick after start',
        });
      }

      const callerSeat = ctx.seat.seat;
      if (!(await callerIsCreator(tx, input.gameId, callerSeat))) {
        throw new TRPCError({ code: 'FORBIDDEN' });
      }
      if (input.targetSeat === callerSeat) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'the creator cannot kick themselves',
        });
      }

      return removeLobbySeat(tx, input.gameId, input.targetSeat);
    });
    publishAppendedEvents(rooms, input.gameId, result.appended);
    return { kickedSeat: result.kickedSeat };
  });

/** Caller holds the lobby lock and has authorized removal. */
export async function removeLobbySeat(
  tx: Tx,
  gameId: string,
  targetSeat: number,
) {
  const deleted = await tx
    .delete(gamePlayers)
    .where(
      and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.seat, targetSeat)),
    )
    .returning({ userId: gamePlayers.userId, team: gamePlayers.team });
  if (deleted.length === 0) throw new TRPCError({ code: 'NOT_FOUND' });

  if (deleted[0]!.userId !== null) {
    await anonymizeCurrentJoin(tx, gameId, targetSeat, 'Player');
  }

  const appended = await appendEvents(tx, gameId, [
    {
      type: 'PlayerKicked',
      seat: targetSeat,
      team: deleted[0]!.team,
    },
  ]);

  return { kickedSeat: targetSeat, appended };
}

/** Only the current registered occupant is identifiable under the game lock.
 * A prior kick ends that association. Preseated players may have no join. */
export async function anonymizeCurrentJoin(
  tx: Tx,
  gameId: string,
  seat: number,
  name: string,
) {
  const latest = tx
    .select({ id: gameEvents.id })
    .from(gameEvents)
    .where(
      and(
        eq(gameEvents.gameId, gameId),
        eq(gameEvents.actorSeat, seat),
        inArray(gameEvents.type, ['PlayerJoined', 'PlayerKicked']),
      ),
    )
    .orderBy(desc(gameEvents.seq))
    .limit(1);

  await tx
    .update(gameEvents)
    .set({
      payload: sql`jsonb_set(${gameEvents.payload}, '{name}', to_jsonb(${name}::text))`,
    })
    .where(
      and(
        inArray(gameEvents.id, latest),
        eq(gameEvents.type, 'PlayerJoined'),
        sql`${gameEvents.payload}->>'isGuest' = 'false'`,
      ),
    );
}
