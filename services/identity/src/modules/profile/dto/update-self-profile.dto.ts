import { Transform } from 'class-transformer';

import { IsString, Length, Matches } from 'class-validator';

export class UpdateSelfProfileDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.normalize('NFC').trim() : value,
  )
  @IsString()
  @Length(2, 150)
  @Matches(/^[^\p{Cc}\p{Cs}]+$/u, {
    message: 'Display name contains invalid characters',
  })
  displayName!: string;
}
