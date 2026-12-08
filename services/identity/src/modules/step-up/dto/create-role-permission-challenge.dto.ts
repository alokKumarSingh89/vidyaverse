import {
  IsEnum,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  UpdateRolePermissionsDto,
} from '../../authorization/dto/update-role-permissions.dto.js';

export class CreateRolePermissionChallengeDto
  extends UpdateRolePermissionsDto {
  @IsEnum(RoleCode)
  roleCode!: RoleCode;

  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  password!: string;
}
