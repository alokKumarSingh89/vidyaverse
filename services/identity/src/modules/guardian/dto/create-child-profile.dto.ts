import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

export class CreateChildProfileDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().normalize('NFC') : value,
  )
  @IsString()
  @Length(2, 150)
  @Matches(/^[^\p{Cc}\p{Cs}]+$/u)
  displayName!: string;
}
