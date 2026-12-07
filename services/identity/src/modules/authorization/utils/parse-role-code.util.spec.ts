import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { parseRoleCode } from './parse-role-code.util.js';

describe('parseRoleCode', () => {
  it.each(Object.values(RoleCode))('accepts valid role code %s', (roleCode) => {
    expect(parseRoleCode(roleCode)).toBe(roleCode);
  });

  it.each([
    undefined,
    null,
    '',
    'INVALID',
    'admin',
    'super_admin',
    ' ADMIN',
    'ADMIN ',
    'ADMIN\n',
    'constructor',
    '__proto__',
    'toString',
    123,
    true,
    {},
    ['ADMIN'],
  ])('rejects invalid role code %j', (value) => {
    expect(() => parseRoleCode(value)).toThrow(BadRequestException);
  });

  it('returns a sanitized validation error', () => {
    expect(() => parseRoleCode('INVALID')).toThrow('Invalid role code');
  });
});
