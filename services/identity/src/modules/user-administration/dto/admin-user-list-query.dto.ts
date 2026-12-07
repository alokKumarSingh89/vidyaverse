import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { USER_ADMINISTRATION_POLICY } from '../constants/user-administration.constants.js';

function parseInteger(value: unknown): unknown {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value)) {
    return value;
  }

  return Number(value);
}

export class AdminUserListQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().normalize('NFC') : value,
  )
  @IsString()
  @MinLength(USER_ADMINISTRATION_POLICY.search.minLength)
  @MaxLength(USER_ADMINISTRATION_POLICY.search.maxLength)
  search?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(UserStatus)
  status?: UserStatus;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(RoleCode)
  role?: RoleCode;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(USER_ADMINISTRATION_POLICY.pagination.maxLimit)
  limit: number = USER_ADMINISTRATION_POLICY.pagination.defaultLimit;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(0)
  @Max(USER_ADMINISTRATION_POLICY.pagination.maxOffset)
  offset: number = 0;
}
