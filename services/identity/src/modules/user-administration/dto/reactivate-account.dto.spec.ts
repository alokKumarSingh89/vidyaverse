import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { ReactivateAccountDto } from './reactivate-account.dto.js';

async function validateBody(body: Record<string, unknown>) {
  const dto = plainToInstance(ReactivateAccountDto, body);

  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  return { dto, errors };
}

describe('ReactivateAccountDto', () => {
  it('accepts a valid reason', async () => {
    const { errors } = await validateBody({
      reason: 'Account investigation completed',
    });

    expect(errors).toHaveLength(0);
  });

  it('normalizes whitespace', async () => {
    const { dto, errors } = await validateBody({
      reason: '  Account investigation completed  ',
    });

    expect(errors).toHaveLength(0);

    expect(dto.reason).toBe('Account investigation completed');
  });

  it.each([
    {},
    { reason: null },
    { reason: 123 },
    { reason: '' },
    { reason: 'short' },
    { reason: 'a'.repeat(501) },
    { reason: ['Account investigation completed'] },
    {
      reason: 'Account investigation completed',
      restoreSessions: true,
    },
    {
      reason: 'Account investigation completed',
      actorUserId: 'spoofed-actor',
    },
  ])('rejects invalid body %j', async (body) => {
    const { errors } = await validateBody(body);

    expect(errors.length).toBeGreaterThan(0);
  });
});
