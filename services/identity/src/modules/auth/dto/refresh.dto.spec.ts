import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { generateRefreshToken } from '../../refresh-token/utils/refresh-token.util.js';

import { RefreshDto } from './refresh.dto.js';

describe('RefreshDto', () => {
  async function validateInput(input: Record<string, unknown>) {
    return validate(
      plainToInstance(RefreshDto, input),

      {
        whitelist: true,

        forbidNonWhitelisted: true,

        forbidUnknownValues: true,
      },
    );
  }

  it('accepts a valid refresh token', async () => {
    expect(
      await validateInput({
        refreshToken: generateRefreshToken().token,
      }),
    ).toHaveLength(0);
  });

  it.each([
    undefined,
    null,
    '',
    123,
    'a'.repeat(42),
    'a'.repeat(44),
    '!'.repeat(43),
    `${'a'.repeat(42)}\n`,
  ])('rejects invalid refresh token input', async (refreshToken) => {
    expect(
      await validateInput({
        refreshToken,
      }),
    ).not.toHaveLength(0);
  });

  it('rejects unexpected properties', async () => {
    expect(
      await validateInput({
        refreshToken: generateRefreshToken().token,

        userId: 'unexpected-user-id',
      }),
    ).not.toHaveLength(0);
  });
});
