import {
  boolean,
  index,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import type { CardJson } from './games.ts';
import { games } from './games.ts';

/**
 * `game_players` — one row per seat. Hands live here because the privacy
 * boundary matches the table boundary: a player's hand never leaves their own
 * row except through the redacted subscription stream.
 *
 * Registered seats reference Better Auth users at the application layer.
 * Guests join with a name and token hash. A rematch copies only the name
 * because the token belongs to the previous game. Local opponents and
 * deleted online seats also have only a name. Only the local creator can
 * act for both seats.
 */
export const gamePlayers = pgTable(
  'game_players',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gameId: uuid('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    seat: smallint('seat').notNull(),
    team: smallint('team').notNull(),

    // Retained deleted seats have neither a user ID nor a guest token.
    userId: text('user_id'),
    guestName: text('guest_name'),
    guestTokenHash: text('guest_token_hash'),

    // Private hand.
    hand: jsonb('hand').$type<CardJson[]>(),

    // Presence.
    connected: boolean('connected').notNull().default(false),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    isCreator: boolean('is_creator').notNull().default(false),
  },
  (table) => [
    uniqueIndex('game_players_game_seat_idx').on(table.gameId, table.seat),
    index('game_players_user_game_idx').on(table.userId, table.gameId),
  ],
);

export type GamePlayerRow = typeof gamePlayers.$inferSelect;
export type NewGamePlayerRow = typeof gamePlayers.$inferInsert;
