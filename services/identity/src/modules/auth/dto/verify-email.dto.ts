import { Transform } from 'class-transformer';

import {
  Equals,
  IsBoolean,
  IsEnum,
  IsString,
  Length,
  Matches,
} from 'class-validator';

import { RegistrationAccountType } from './register.dto.js';

export class VerifyEmailDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/, {
    message: 'Invalid verification token',
  })
  token!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 150)
  displayName!: string;

  @IsString()
  @Length(15, 128)
  password!: string;

  @IsEnum(RegistrationAccountType)
  accountType!: RegistrationAccountType;

  @IsBoolean()
  @Equals(true)
  adultConfirmed!: boolean;
}
