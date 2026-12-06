import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { Transform } from 'class-transformer';

import { ClientType } from '../../../generated/prisma/enums.js';

import { LOGIN_POLICY } from '../constants/login.constants.js';

export class LoginDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(LOGIN_POLICY.maximumEmailLength)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_POLICY.maximumPasswordLength)
  password!: string;

  @IsUUID('4')
  clientId!: string;

  @IsEnum(ClientType)
  clientType!: ClientType;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.normalize('NFC').trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_POLICY.maximumDeviceNameLength)
  @Matches(/^[^\p{Cc}]+$/u)
  deviceName?: string;
}
