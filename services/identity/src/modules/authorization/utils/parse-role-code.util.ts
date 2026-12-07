import { BadRequestException } from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

const validRoleCodes: ReadonlySet<string> = new Set(Object.values(RoleCode));

export function parseRoleCode(value: unknown): RoleCode {
  if (typeof value !== 'string' || !validRoleCodes.has(value)) {
    throw new BadRequestException('Invalid role code');
  }

  return value as RoleCode;
}
