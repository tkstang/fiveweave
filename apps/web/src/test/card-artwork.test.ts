import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { it } from 'vitest';

it('keeps the web and iPhone cards in step with the card generator', () => {
  const script = path.resolve(
    import.meta.dirname,
    '../../../../scripts/generate-cards.mjs',
  );
  // Exits with an error that names each card that differs.
  execFileSync(process.execPath, [script, '--check'], { encoding: 'utf8' });
});
