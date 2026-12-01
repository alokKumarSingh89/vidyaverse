import { Transform } from 'class-transformer';

import {
  Equals,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsString,
  Length,
  Matches,
} from 'class-validator';

import { PASSWORD_POLICY } from '../constants/password-policy.constants.js';

export enum RegistrationAccountType {
  ADULT_LEARNER = 'ADULT_LEARNER',
  PARENT = 'PARENT',
}

export class RegisterDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 150)
  displayName!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEmail()
  @Length(3, 254)
  @Matches(/^[\x21-\x7E]+$/, {
    message: 'Email must use supported ASCII characters',
  })
  email!: string;

  @IsString()
  @Length(PASSWORD_POLICY.minimumLength, PASSWORD_POLICY.maximumLength)
  password!: string;

  @IsEnum(RegistrationAccountType)
  accountType!: RegistrationAccountType;

  @IsBoolean()
  @Equals(true, {
    message: 'You must confirm that you are at least 18',
  })
  adultConfirmed!: boolean;
}
