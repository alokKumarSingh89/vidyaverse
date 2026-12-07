import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  assertValidRoleCode,
  normalizeResourceIdentifier,
  normalizeRoleManagementActor,
} from './role-management-input.util.js';

describe('Role management input validation', () => {
  const userId = 'aabbccdd-1234-4567-8123-123456789abc';

  const sessionId = '11111111-1111-4111-8111-111111111111';

  it('accepts valid UUIDs', () => {
    expect(normalizeResourceIdentifier(userId)).toBe(userId);
  });

  it('normalizes uppercase UUIDs', () => {
    expect(normalizeResourceIdentifier(userId.toUpperCase())).toBe(userId);
  });

  it.each([
    null,
    undefined,
    '',
    123,
    {},
    [],
    'invalid-uuid',
    ' ' + userId,
    userId + ' ',
    userId + '\n',
    userId.replaceAll('-', ''),
  ])('rejects invalid identifiers: %s', (value) => {
    expect(() => normalizeResourceIdentifier(value)).toThrow(
      BadRequestException,
    );
  });

  it('normalizes actor identifiers', () => {
    expect(
      normalizeRoleManagementActor({
        userId: userId.toUpperCase(),

        sessionId,
      }),
    ).toEqual({
      userId,

      sessionId,
    });
  });

  it('rejects invalid actor session identifiers', () => {
    expect(() =>
      normalizeRoleManagementActor({
        userId,

        sessionId: 'invalid',
      }),
    ).toThrow(BadRequestException);
  });

  it.each(Object.values(RoleCode))('accepts role %s', (role) => {
    expect(() => assertValidRoleCode(role)).not.toThrow();
  });

  it.each([
    null,
    undefined,
    '',
    'admin',
    'SUPER_ADMIN ',
    'UNKNOWN_ROLE',
    '*',
    123,
    {},
  ])('rejects invalid role %s', (role) => {
    expect(() => assertValidRoleCode(role)).toThrow(BadRequestException);
  });
});
