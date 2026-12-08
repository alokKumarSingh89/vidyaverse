import { Transform } from 'class-transformer';

import { IsString, MinLength, MaxLength } from 'class-validator';

import { USER_ADMINISTRATION_POLICY } from '../constants/user-administration.constants.js';

export class SuspendAccountDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().normalize('NFC') : value,
  )
  @IsString()
  @MinLength(USER_ADMINISTRATION_POLICY.suspension.minReasonLength)
  @MaxLength(USER_ADMINISTRATION_POLICY.suspension.maxReasonLength)
  reason!: string;
}
