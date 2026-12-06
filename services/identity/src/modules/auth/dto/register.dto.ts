import { Transform } from 'class-transformer';

import { IsEmail, IsString, Length, Matches } from 'class-validator';

export enum RegistrationAccountType {
  ADULT_LEARNER = 'ADULT_LEARNER',
  PARENT = 'PARENT',
}

export class RegisterDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsEmail()
  @Length(3, 254)
  @Matches(/^[\x21-\x7E]+$/)
  email!: string;
}
