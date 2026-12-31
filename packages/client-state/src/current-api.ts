interface ApiResponse {
  status: number;
  clone(): { json(): Promise<unknown> };
}

export const GAME_UPDATING_MESSAGE =
  'The game is being updated. Try again in a few minutes.';

/**
 * An API older than this client has no route at its path, so it answers with the
 * server's own 404 instead of a tRPC error. Explain that to the player.
 */
export async function requireCurrentApi<T extends ApiResponse>(
  response: T,
): Promise<T> {
  if (response.status !== 404) return response;
  const body = await response
    .clone()
    .json()
    .catch(() => null);
  const reply: unknown = Array.isArray(body) ? body[0] : body;
  const isTRPCError =
    typeof reply === 'object' &&
    reply !== null &&
    'error' in reply &&
    typeof reply.error === 'object';
  if (isTRPCError) return response;
  throw new Error(GAME_UPDATING_MESSAGE);
}
