import { randomUUID } from 'node:crypto';

import { ServiceUnavailableException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { validateIdentityContext } from './identity-context.util.js';

const token = {
  userId: randomUUID(),

  sessionId: randomUUID(),

  tokenId: randomUUID(),

  issuedAt: 1000,

  expiresAt: 1300,
};

const context = {
  userId: token.userId,

  sessionId: token.sessionId,

  permissions: ['curriculum.read', 'curriculum.publish'],
};

describe('validateIdentityContext', () => {
  it('accepts a matching identity context', () => {
    expect(validateIdentityContext(context, token)).toEqual({
      ...context,
      permissions: [...context.permissions].sort(),
    });
  });

  it('accepts an empty permission set', () => {
    expect(validateIdentityContext({ ...context, permissions: [] }, token).permissions).toEqual([]);
  });

  it.each([
    null,

    undefined,

    [],

    {},

    { ...context, userId: randomUUID() },

    { ...context, sessionId: randomUUID() },

    { ...context, permissions: null },

    { ...context, permissions: 'curriculum.publish' },

    { ...context, permissions: [123] },

    { ...context, permissions: [''] },

    { ...context, permissions: ['*'] },

    { ...context, permissions: ['curriculum.*'] },

    { ...context, permissions: ['invalid permission'] },

    { ...context, permissions: ['a'.repeat(129)] },

    {
      ...context,
      permissions: Array(513).fill('curriculum.read'),
    },
  ])('rejects invalid context: %j', (value) => {
    expect(() => validateIdentityContext(value, token)).toThrow(ServiceUnavailableException);
  });

  it('removes duplicate permissions', () => {
    expect(
      validateIdentityContext(
        {
          ...context,
          permissions: ['curriculum.read', 'curriculum.read'],
        },
        token,
      ).permissions,
    ).toEqual(['curriculum.read']);
  });

  it('returns an immutable principal', () => {
    const principal = validateIdentityContext(context, token);

    expect(Object.isFrozen(principal)).toBe(true);

    expect(Object.isFrozen(principal.permissions)).toBe(true);
  });
});
