import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { ChangePasswordDto } from './change-password.dto.js';

describe('ChangePasswordDto', () => {
  const validInput = {
    currentPassword: 'Current-password-2026',

    newPassword: 'New-secure-password-2026',
  };

  async function validateInput(input: Record<string, unknown>) {
    return validate(
      plainToInstance(
        ChangePasswordDto,

        input,
      ),

      {
        whitelist: true,

        forbidNonWhitelisted: true,

        forbidUnknownValues: true,
      },
    );
  }

  it('accepts valid passwords', async () => {
    expect(await validateInput(validInput)).toHaveLength(0);
  });

  it.each([undefined, null, '', 123, 'a'.repeat(129)])(
    'rejects invalid current password',
    async (currentPassword) => {
      expect(
        await validateInput({
          ...validInput,

          currentPassword,
        }),
      ).not.toHaveLength(0);
    },
  );

  it.each([undefined, null, '', 123, 'short', 'a'.repeat(129)])(
    'rejects invalid new password',
    async (newPassword) => {
      expect(
        await validateInput({
          ...validInput,

          newPassword,
        }),
      ).not.toHaveLength(0);
    },
  );

  it('accepts the minimum password length', async () => {
    expect(
      await validateInput({
        ...validInput,

        newPassword: 'a'.repeat(15),
      }),
    ).toHaveLength(0);
  });

  it('accepts the maximum password length', async () => {
    expect(
      await validateInput({
        ...validInput,

        newPassword: 'a'.repeat(128),
      }),
    ).toHaveLength(0);
  });

  it('preserves password whitespace', async () => {
    const dto = plainToInstance(
      ChangePasswordDto,

      {
        currentPassword: ' Current-password-2026 ',

        newPassword: ' New-secure-password-2026 ',
      },
    );

    expect(dto.currentPassword).toBe(' Current-password-2026 ');

    expect(dto.newPassword).toBe(' New-secure-password-2026 ');
  });

  it('rejects unexpected properties', async () => {
    expect(
      await validateInput({
        ...validInput,

        userId: 'another-user',
      }),
    ).not.toHaveLength(0);
  });
});
