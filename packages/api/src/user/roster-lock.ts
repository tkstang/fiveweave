import { TRPCError } from '@trpc/server';
import { inArray } from 'drizzle-orm';

import { user } from '../db/schema/auth.ts';
import type { Tx } from '../game/state-mapping.ts';

// Game identities have no FK. Serialize new references with account deletion,
// including requests already authorized on a long-lived connection.
export async function lockRosterUsers(tx: Tx, ids: string[]) {
  if (!ids.length) return;
  const rows = await tx
    .select({ id: user.id })
    .from(user)
    .where(inArray(user.id, ids))
    .orderBy(user.id)
    .for('key share');
  if (rows.length !== ids.length) throw new TRPCError({ code: 'UNAUTHORIZED' });
}
