import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { RoleCodePipe } from './role-code.pipe.js';

describe('RoleCodePipe', () => {
  const pipe = new RoleCodePipe();

  it.each(Object.values(RoleCode))('accepts valid role %s', (roleCode) => {
    expect(pipe.transform(roleCode)).toBe(roleCode);
  });

  it.each([
    'INVALID',
    'admin',
    'super_admin',
    '',
    ' ',
    ' ADMIN',
    'ADMIN ',
    'ADMIN,SUPER_ADMIN',
    '__proto__',
    'constructor',
    null,
    undefined,
    123,
    true,
    {},
    ['ADMIN'],
  ])('rejects invalid role value %j', (value) => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });

  it('returns a sanitized validation error', () => {
    expect(() => pipe.transform('INVALID')).toThrow('Invalid role code');
  });
});
