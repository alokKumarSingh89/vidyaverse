import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { AdminUserListQueryDto } from './admin-user-list-query.dto.js';

async function validateQuery(query: Record<string, unknown>) {
  const dto = plainToInstance(AdminUserListQueryDto, query);

  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  return { dto, errors };
}

describe('AdminUserListQueryDto', () => {
  it('uses default pagination', async () => {
    const { dto, errors } = await validateQuery({});

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(20);
    expect(dto.offset).toBe(0);
  });

  it('converts valid numeric strings', async () => {
    const { dto, errors } = await validateQuery({
      limit: '50',
      offset: '100',
    });

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(50);
    expect(dto.offset).toBe(100);
  });

  it('normalizes search text', async () => {
    const { dto, errors } = await validateQuery({
      search: '  Cafe\u0301  ',
    });

    expect(errors).toHaveLength(0);
    expect(dto.search).toBe('Café');
  });

  it('accepts valid filters', async () => {
    const { errors } = await validateQuery({
      status: 'ACTIVE',
      role: 'STUDENT',
      search: 'learner',
    });

    expect(errors).toHaveLength(0);
  });

  it.each([
    { limit: '0' },
    { limit: '101' },
    { limit: '-1' },
    { limit: '1.5' },
    { limit: '1e1' },
    { limit: '0x10' },
    { limit: '01' },
    { limit: '' },
    { limit: ' 20 ' },
    { limit: null },
    { limit: ['10', '20'] },
    { offset: '-1' },
    { offset: '10001' },
    { offset: '1.5' },
    { offset: null },
    { status: 'UNKNOWN' },
    { status: null },
    { role: 'UNKNOWN' },
    { role: null },
    { search: '' },
    { search: 'a' },
    { search: 'a'.repeat(101) },
    { search: null },
    { search: ['test', 'user'] },
    { userId: 'spoofed-user' },
    { actor: { userId: 'spoofed-user' } },
    { permissions: ['identity.user.list'] },
  ])('rejects invalid query %j', async (query) => {
    const { errors } = await validateQuery(query);

    expect(errors.length).toBeGreaterThan(0);
  });
});
