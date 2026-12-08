import {
  IsEnum,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

import { RoleCode, StepUpOperation } from '../../../generated/prisma/enums.js';

export class CreateStepUpChallengeDto {
  @IsUUID()
  targetUserId!: string;

  @IsEnum(RoleCode)
  roleCode!: RoleCode;

  @IsIn([
    StepUpOperation.ASSIGN_ROLE,
    StepUpOperation.REVOKE_ROLE,
  ])
  operation!: StepUpOperation;

  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}
