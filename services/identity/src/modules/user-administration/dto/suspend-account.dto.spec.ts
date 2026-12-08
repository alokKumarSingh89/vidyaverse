import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { SuspendAccountDto } from './suspend-account.dto.js';

async function validateBody(body: Record<string, unknown>) {
  const dto = plainToInstance(SuspendAccountDto, body);

  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  return { dto, errors };
}

describe('SuspendAccountDto', () => {
  it('accepts a valid suspension reason', async () => {
    const { errors } = await validateBody({
      reason: 'Account security investigation',
    });

    expect(errors).toHaveLength(0);
  });

  it('normalizes surrounding whitespace', async () => {
    const { dto, errors } = await validateBody({
      reason: '  Account security investigation  ',
    });

    expect(errors).toHaveLength(0);

    expect(dto.reason).toBe('Account security investigation');
  });

  it.each([
    {},
    { reason: null },
    { reason: 123 },
    { reason: '' },
    { reason: 'short' },
    { reason: 'a'.repeat(501) },
    { reason: ['Account security investigation'] },
    {
      reason: 'Account security investigation',
      actorUserId: 'spoofed-actor',
    },
    {
      reason: 'Account security investigation',
      status: 'ACTIVE',
    },
  ])('rejects invalid body %j', async (body) => {
    const { errors } = await validateBody(body);

    expect(errors.length).toBeGreaterThan(0);
  });
});
