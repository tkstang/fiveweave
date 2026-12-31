import { initTRPC } from '@trpc/server';
import { TRPC_ERROR_CODES_BY_KEY } from '@trpc/server/rpc';

/** The path used by clients built for the previous board. */
export const RETIRED_API_PATH = '/trpc';

/**
 * Has no procedures, so nothing sent here can read, play or follow a game.
 * Every HTTP call and WebSocket subscription gets the update notice instead.
 *
 * The code must not be `NOT_FOUND`: earlier iPhone builds respond to that by
 * deleting the guest's saved seat.
 */
export const retiredRouter = initTRPC
  .create({
    errorFormatter: ({ shape }) => ({
      ...shape,
      message:
        'The game has been updated. Reload this page, or update the app, to keep playing.',
      code: TRPC_ERROR_CODES_BY_KEY.PRECONDITION_FAILED,
      data: { code: 'PRECONDITION_FAILED' as const, httpStatus: 412 },
    }),
  })
  .router({});
