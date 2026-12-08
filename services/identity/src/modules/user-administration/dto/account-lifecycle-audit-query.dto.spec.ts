import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { AccountLifecycleAction } from '../../../generated/prisma/enums.js';

import { AccountLifecycleAuditQueryDto } from './account-lifecycle-audit-query.dto.js';

async function validateQuery(query: Record<string, unknown>) {
  const dto = plainToInstance(AccountLifecycleAuditQueryDto, query);

  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  return { dto, errors };
}

describe('AccountLifecycleAuditQueryDto', () => {
  it('provides default pagination', async () => {
    const { dto, errors } = await validateQuery({});

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(20);
    expect(dto.offset).toBe(0);
  });

  it('accepts valid filters', async () => {
    const { dto, errors } = await validateQuery({
      limit: '50',
      offset: '100',
      action: AccountLifecycleAction.SESSIONS_REVOKED,
      targetUserId: '11111111-1111-4111-8111-111111111111',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-09T00:00:00+05:30',
    });

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(50);
    expect(dto.offset).toBe(100);
  });

  it.each([
    { limit: '0' },
    { limit: '101' },
    { limit: '1e2' },
    { limit: '1.5' },
    { limit: null },
    { limit: ['10', '20'] },
    { offset: '-1' },
    { offset: '10001' },
    { action: 'INVALID' },
    { action: null },
    { actorUserId: 'invalid' },
    { targetUserId: 'invalid' },
    { targetSessionId: 'invalid' },
    { from: 'invalid' },
    { from: '2026-12-01' },
    { from: '2026-12-01T00:00:00' },
    { from: '2026-02-30T00:00:00Z' },
    { to: null },
    { passwordHash: true },
    { includeCredentials: true },
  ])('rejects invalid query %j', async (query) => {
    const { errors } = await validateQuery(query);

    expect(errors.length).toBeGreaterThan(0);
  });
});
