import { Transform } from 'class-transformer';

import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsUUID,
  Max,
  Min,
  ValidateIf,
  Matches,
} from 'class-validator';

import { AccountLifecycleAction } from '../../../generated/prisma/enums.js';

import { ACCOUNT_LIFECYCLE_AUDIT_POLICY } from '../constants/account-lifecycle-audit.constants.js';

function parseInteger(value: unknown): unknown {
  if (typeof value === 'string' && /^\d{1,5}$/.test(value)) {
    return Number(value);
  }

  return value;
}

export class AccountLifecycleAuditQueryDto {
  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(ACCOUNT_LIFECYCLE_AUDIT_POLICY.maxLimit)
  limit: number = ACCOUNT_LIFECYCLE_AUDIT_POLICY.defaultLimit;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(0)
  @Max(ACCOUNT_LIFECYCLE_AUDIT_POLICY.maxOffset)
  offset: number = 0;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(AccountLifecycleAction)
  action?: AccountLifecycleAction;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  actorUserId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  targetUserId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  targetSessionId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  from?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  to?: string;
}
