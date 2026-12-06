import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { ClientType } from '../../../generated/prisma/enums.js';

import { LoginDto } from './login.dto.js';

describe('LoginDto', () => {
  function validInput() {
    return {
      email: 'student@example.com',

      password: 'secure-password-example',

      clientId: randomUUID(),

      clientType: ClientType.WEB,

      deviceName: 'Chrome on macOS',
    };
  }

  async function validateInput(input: Record<string, unknown>) {
    const dto = plainToInstance(
      LoginDto,

      input,
    );

    const errors = await validate(dto, {
      whitelist: true,

      forbidNonWhitelisted: true,

      forbidUnknownValues: true,

      validationError: {
        target: false,

        value: false,
      },
    });

    return {
      dto,

      errors,
    };
  }

  it('accepts valid login data', async () => {
    const result = await validateInput(validInput());

    expect(result.errors).toHaveLength(0);
  });

  it('normalizes email addresses', async () => {
    const result = await validateInput({
      ...validInput(),

      email: ' STUDENT@EXAMPLE.COM ',
    });

    expect(result.dto.email).toBe('student@example.com');

    expect(result.errors).toHaveLength(0);
  });

  it('preserves password whitespace', async () => {
    const password = ' password-with-whitespace ';

    const result = await validateInput({
      ...validInput(),

      password,
    });

    expect(result.dto.password).toBe(password);
  });

  it.each([
    ['email', 'invalid-email'],

    ['password', ''],

    ['password', 'a'.repeat(129)],

    ['password', 123456],

    ['clientId', 'invalid-uuid'],

    ['clientType', 'INVALID'],

    ['deviceName', 'a'.repeat(151)],

    ['deviceName', '   '],
  ])('rejects invalid %s', async (property, value) => {
    const result = await validateInput({
      ...validInput(),

      [property]: value,
    });

    expect(result.errors.some((error) => error.property === property)).toBe(
      true,
    );
  });

  it('accepts omitted device names', async () => {
    const result = await validateInput({
      ...validInput(),

      deviceName: undefined,
    });

    expect(result.errors).toHaveLength(0);
  });

  it('rejects unexpected properties', async () => {
    const result = await validateInput({
      ...validInput(),

      role: 'SUPER_ADMIN',
    });

    expect(result.errors.some((error) => error.property === 'role')).toBe(true);
  });
});
