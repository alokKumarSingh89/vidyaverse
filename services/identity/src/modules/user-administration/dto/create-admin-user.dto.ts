import { Transform } from 'class-transformer';

import { IsString, Length } from 'class-validator';

import { RegisterDto } from '../../auth/dto/register.dto.js';

export class CreateAdminUserDto extends RegisterDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 150)
  displayName!: string;
}
