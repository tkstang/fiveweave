import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import { expect, test } from '@playwright/test';

test('a player can cancel, correct a password, then delete and return signed out', async ({
  page,
}, testInfo) => {
  test.skip(!process.env.DATABASE_URL_TEST, 'DATABASE_URL_TEST is required');
  // Both browser profiles share the API's one-minute auth quota. A signup
  // can still succeed while leaving no room to check the session or delete.
  const probe = await page.request.get(
    'http://127.0.0.1:3001/api/auth/get-session',
  );
  const headers = probe.headers();
  expect([200, 429]).toContain(probe.status());
  if (probe.status() === 429 || Number(headers['x-ratelimit-remaining']) < 8) {
    const seconds = Number(
      headers['retry-after'] ?? headers['x-ratelimit-reset'],
    );
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(60);
    testInfo.setTimeout(testInfo.timeout + seconds * 1000);
    await delay(seconds * 1000);
  }

  const password = randomUUID();
  const email = `taylor-${randomUUID().slice(0, 8)}@example.com`;
  await page.goto('/signup');
  await page.getByLabel('Name').fill('Taylor');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  const open = page.getByRole('link', { name: 'Delete account' });
  await open.click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await page.route(
    '**/api/auth/list-accounts*',
    (route) =>
      route.fulfill({
        status: 503,
        json: { message: 'Unavailable' },
      }),
    { times: 1 },
  );
  await open.click();
  const confirm = page.getByRole('button', {
    name: 'Permanently delete account',
  });
  await expect(
    page.getByText('Could not check your sign-in method.'),
  ).toBeVisible();
  await expect(confirm).toBeDisabled();
  await expect(page.getByLabel('Current password')).toHaveCount(0);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByLabel('Current password')).toBeVisible();
  await expect(confirm).toBeDisabled();
  await expect(page.getByText(/Older game logs may still show/)).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(
    page.getByText(/guest game access in this browser/i),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('confirmation.png'),
    fullPage: true,
  });
  await page.getByLabel('Current password').fill('wrong');
  await confirm.click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    /password/i,
  );
  await page.getByLabel('Current password').fill(password);
  await confirm.click();
  await expect(page).toHaveURL(/\/login$/);
  expect(
    (await page.context().cookies()).some((c) =>
      c.name.endsWith('session_token'),
    ),
  ).toBe(false);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
});
