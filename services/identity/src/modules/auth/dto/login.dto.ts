import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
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

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.normalize('NFC').trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_POLICY.maximumDeviceNameLength)
  deviceName?: string;
}
