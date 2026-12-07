import { describe, expect, it } from 'vitest';

import { isValidAuthorizationRequirement } from './authorization-requirement-validation.util.js';

describe('Authorization requirement validation', () => {
  it.each([
    {
      mode: 'ALL',
      values: ['ADMIN'],
    },
    {
      mode: 'ANY',
      values: ['ADMIN', 'SUPER_ADMIN'],
    },
    {
      mode: 'ALL',
      values: ['identity.role.read'],
    },
  ])('accepts valid requirement %j', (requirement) => {
    expect(isValidAuthorizationRequirement(requirement)).toBe(true);
  });

  it.each(
    [
      null,
      undefined,
      true,
      false,
      123,
      'ADMIN',
      [],
      {},
      { mode: 'ALL' },
      { values: ['ADMIN'] },
      { mode: 'UNKNOWN', values: ['ADMIN'] },
      { mode: 'ALL', values: [] },
      { mode: 'ALL', values: null },
      { mode: 'ALL', values: 'ADMIN' },
      { mode: 'ALL', values: [null] },
      { mode: 'ALL', values: [123] },
      { mode: 'ALL', values: [''] },
      { mode: 'ALL', values: [' '] },
      { mode: 'ALL', values: [' ADMIN'] },
      { mode: 'ALL', values: ['ADMIN '] },
      {
        mode: 'ALL',
        values: ['a'.repeat(151)],
      },
      {
        mode: 'ALL',
        values: ['ADMIN', null],
      },
    ].map((requirement) => ({
      requirement,
    })),
  )('rejects invalid requirement $requirement', ({ requirement }) => {
    expect(isValidAuthorizationRequirement(requirement)).toBe(false);
  });
});
