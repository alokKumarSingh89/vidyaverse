import { Transform } from 'class-transformer';

import { IsInt, Min, Max } from 'class-validator';

import { ADMIN_SESSION_MANAGEMENT_POLICY } from '../constants/admin-session-management.constants.js';

function parseInteger(value: unknown): unknown {
  if (typeof value === 'string' && /^\d{1,5}$/.test(value)) {
    return Number(value);
  }

  return value;
}

export class AdminSessionListQueryDto {
  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(ADMIN_SESSION_MANAGEMENT_POLICY.maxLimit)
  limit: number = ADMIN_SESSION_MANAGEMENT_POLICY.defaultLimit;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(0)
  @Max(ADMIN_SESSION_MANAGEMENT_POLICY.maxOffset)
  offset: number = 0;
}
