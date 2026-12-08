import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { ROLE_PERMISSION_POLICY } from '../utils/role-permission-policy.util.js';

export class UpdateRolePermissionsDto {
  @IsArray()
  @ArrayMaxSize(ROLE_PERMISSION_POLICY.maximumPermissions)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(ROLE_PERMISSION_POLICY.maximumCodeLength, {
    each: true,
  })
  @Matches(/^[a-z][a-z0-9._:-]*$/, {
    each: true,
  })
  expectedPermissions!: string[];

  @IsArray()
  @ArrayMaxSize(ROLE_PERMISSION_POLICY.maximumPermissions)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(ROLE_PERMISSION_POLICY.maximumCodeLength, {
    each: true,
  })
  @Matches(/^[a-z][a-z0-9._:-]*$/, {
    each: true,
  })
  permissions!: string[];
}
