import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { AdminSessionListQueryDto } from './admin-session-list-query.dto.js';

async function validateQuery(query: Record<string, unknown>) {
  const dto = plainToInstance(AdminSessionListQueryDto, query);

  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
  });

  return { dto, errors };
}

describe('AdminSessionListQueryDto', () => {
  it('provides default pagination', async () => {
    const { dto, errors } = await validateQuery({});

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(20);
    expect(dto.offset).toBe(0);
  });

  it('transforms integer query strings', async () => {
    const { dto, errors } = await validateQuery({
      limit: '50',
      offset: '100',
    });

    expect(errors).toHaveLength(0);
    expect(dto.limit).toBe(50);
    expect(dto.offset).toBe(100);
  });

  it.each([
    { limit: '0' },
    { limit: '101' },
    { limit: '1.5' },
    { limit: '1e2' },
    { limit: 'abc' },
    { limit: ['20', '30'] },
    { limit: null },
    { offset: '-1' },
    { offset: '10001' },
    { offset: '' },
    { offset: 'Infinity' },
    { userId: 'spoofed-user' },
  ])('rejects invalid query %j', async (query) => {
    const { errors } = await validateQuery(query);

    expect(errors.length).toBeGreaterThan(0);
  });
});
