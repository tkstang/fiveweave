import { describe, expect, it } from 'vitest';

import { parseEnv } from '../env.ts';
import {
  partitionWebCookies,
  resolveAuthCookieAttributes,
  serializeGuestCookieAttributes,
} from './cookie-attributes.ts';

const base = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  BETTER_AUTH_SECRET: 'a-very-secret-value-at-least-32-chars',
};

describe('auth cookie attributes', () => {
  it('defaults production deploys to cross-site cookie attributes', () => {
    const env = parseEnv({
      ...base,
      NODE_ENV: 'production',
      BETTER_AUTH_URL: 'https://sequence-api.up.railway.app',
      WEB_ORIGIN: 'https://sequence.vercel.app',
    } as NodeJS.ProcessEnv);

    const attributes = resolveAuthCookieAttributes(env);

    expect(attributes).toEqual({
      httpOnly: true,
      sameSite: 'none',
      secure: true,
    });
    expect(serializeGuestCookieAttributes(attributes)).toBe(
      'Path=/; HttpOnly; SameSite=None; Secure',
    );
  });

  it('partitions fresh web sessions and guest seats without changing OAuth state', () => {
    const flags = 'Path=/; HttpOnly; Secure; SameSite=None';
    const session = `session=new; ${flags}`;
    const guest = `sequence_guest=seat; ${flags}`;
    const state = `state=redirect; ${flags}`;
    const names = new Set(['session', 'sequence_guest']);
    expect(
      partitionWebCookies([session, guest, state], undefined, names),
    ).toEqual([`${session}; Partitioned`, `${guest}; Partitioned`, state]);
  });

  it('allows a shared-site deploy to opt back into Lax cookies', () => {
    const env = parseEnv({
      ...base,
      NODE_ENV: 'production',
      AUTH_COOKIE_SAME_SITE: 'lax',
    } as NodeJS.ProcessEnv);

    expect(resolveAuthCookieAttributes(env)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
    });
  });

  it('keeps local development cookies non-secure and same-site', () => {
    const env = parseEnv(base as NodeJS.ProcessEnv);

    expect(resolveAuthCookieAttributes(env)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
    });
  });
});
