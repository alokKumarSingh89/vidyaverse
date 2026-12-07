import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

import { PASSWORD_POLICY } from '../../auth/constants/password-policy.constants.js';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(PASSWORD_POLICY.maximumLength)
  currentPassword!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.minimumLength)
  @MaxLength(PASSWORD_POLICY.maximumLength)
  newPassword!: string;
}
