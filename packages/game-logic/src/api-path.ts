/**
 * Where every client reaches the game API, over HTTP and WebSocket.
 *
 * Position IDs stay the same when the board is rearranged, so a client and
 * server with different boards would misread each other's moves. The path ships
 * with the board: change both together, and builds from either side of the
 * change cannot reach each other.
 */
export const GAME_API_PATH = '/trpc-v2';
