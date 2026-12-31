import { expect, test } from '@playwright/test';

import {
  closeTestDb,
  createLocalGame,
  playFirstHighlightedMove,
} from './helpers.ts';

const hasTestDb = Boolean(process.env.DATABASE_URL_TEST);

test.describe('reconnect recovery', () => {
  test.skip(!hasTestDb, 'DATABASE_URL_TEST is required for DB-backed e2e');

  test.afterAll(async () => {
    await closeTestDb();
  });

  test('reload recovers the current active game snapshot', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const { gameId } = await createLocalGame(context, 'ReloadHost');

    await page.goto(`/game/${gameId}`);
    const board = page.getByRole('grid', { name: /fiveweave board/i });
    await expect(board).toBeVisible();
    await playFirstHighlightedMove(page);
    await expect(
      page.getByRole('button', { name: /show hand/i }),
    ).toBeVisible();

    await page.reload();
    await expect(board).toBeVisible();
    // The next player has not taken the device yet, so their hand stays covered.
    const showHand = page.getByRole('button', { name: /show hand/i });
    await expect(showHand).toBeVisible();
    await expect(page.getByLabel('Your hand')).toHaveCount(0);
    await showHand.click();
    await expect(page.getByLabel('Your hand')).toBeVisible();

    await context.close();
  });
});
