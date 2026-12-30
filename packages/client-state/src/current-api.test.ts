import { expect, it } from 'vitest';

import { requireCurrentApi } from './current-api.ts';

const notFound = {
  error: {
    message: 'Game not found',
    code: -32004,
    data: { code: 'NOT_FOUND', httpStatus: 404 },
  },
};

it.each([
  ['single', notFound],
  ['batched', [notFound]],
])('passes on a %s game error from a current API', async (_kind, body) => {
  const response = {
    status: 404,
    clone: () => ({ json: async () => body }),
  };

  expect(await requireCurrentApi(response)).toBe(response);
});
