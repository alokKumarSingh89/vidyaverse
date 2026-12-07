import { Transform } from 'class-transformer';

import {
  IsEnum,
  IsISO8601,
  IsInt,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../../../generated/prisma/enums.js';

import { SECURITY_AUDIT_POLICY } from '../constants/security-audit.constants.js';

export class ListSecurityAuditDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => {
    if (typeof value === 'string' && /^[1-9]\d{0,2}$/.test(value)) {
      return Number(value);
    }

    return value;
  })
  @IsInt()
  @Min(1)
  @Max(SECURITY_AUDIT_POLICY.maximumPageSize)
  limit: number = SECURITY_AUDIT_POLICY.defaultPageSize;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(SECURITY_AUDIT_POLICY.maximumCursorLength)
  cursor?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(SecurityAuditAction)
  action?: SecurityAuditAction;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(SecurityAuditOutcome)
  outcome?: SecurityAuditOutcome;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(SecurityAuditActorType)
  actorType?: SecurityAuditActorType;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  actorUserId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  targetUserId?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(RoleCode)
  roleCode?: RoleCode;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  from?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsISO8601({
    strict: true,
    strictSeparator: true,
  })
  to?: string;
}
