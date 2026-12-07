import {
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import { PASSWORD_POLICY } from '../../auth/constants/password-policy.constants.js';

import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

export class ResetPasswordDto {
  @IsString()
  @Length(
    PASSWORD_RESET_POLICY.encodedTokenLength,
    PASSWORD_RESET_POLICY.encodedTokenLength,
  )
  @Matches(/^[A-Za-z0-9_-]{43}$(?![\s\S])/)
  token!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.minimumLength)
  @MaxLength(PASSWORD_POLICY.maximumLength)
  newPassword!: string;
}
