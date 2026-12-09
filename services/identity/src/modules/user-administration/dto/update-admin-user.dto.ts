import { Transform } from 'class-transformer';

import { IsString, Length, Matches } from 'class-validator';

export class UpdateAdminUserDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().normalize('NFC') : value,
  )
  @IsString()
  @Length(2, 150)
  @Matches(/^[^\p{Cc}\p{Cs}]+$/u)
  displayName!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(3, 500)
  @Matches(/^[^\p{Cc}\p{Cs}]+$/u)
  reason!: string;
}
