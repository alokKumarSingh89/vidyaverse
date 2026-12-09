import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { UpdateAdminUserDto } from './update-admin-user.dto.js';

describe('UpdateAdminUserDto', () => {
  const valid = {
    displayName: 'New Name',
    reason: 'Correct display name',
  };

  async function validateInput(input: Record<string, unknown>) {
    return validate(plainToInstance(UpdateAdminUserDto, input), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
  }

  it('accepts a valid request', async () => {
    expect(await validateInput(valid)).toHaveLength(0);
  });

  it('accepts Hindi display names', async () => {
    expect(
      await validateInput({
        ...valid,
        displayName: 'आलोक सिंह',
      }),
    ).toHaveLength(0);
  });

  it.each(['', ' ', 'A', 'A'.repeat(151), 'Name\u0000', null, 123])(
    'rejects invalid display name %j',
    async (displayName) => {
      expect(
        await validateInput({
          ...valid,
          displayName,
        }),
      ).not.toHaveLength(0);
    },
  );

  it.each([
    'email',
    'password',
    'roles',
    'permissions',
    'status',
    'emailVerifiedAt',
    'deletedAt',
  ])('rejects protected field %s', async (field) => {
    expect(
      await validateInput({
        ...valid,
        [field]: 'unauthorized',
      }),
    ).not.toHaveLength(0);
  });

  it('requires an administrative reason', async () => {
    expect(
      await validateInput({
        displayName: 'New Name',
      }),
    ).not.toHaveLength(0);
  });

  it('rejects an excessive reason', async () => {
    expect(
      await validateInput({
        ...valid,
        reason: 'A'.repeat(501),
      }),
    ).not.toHaveLength(0);
  });
});
