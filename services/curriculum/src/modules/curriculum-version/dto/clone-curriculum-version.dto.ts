import { Transform } from 'class-transformer';

import { IsString, Length, Matches, ValidateIf } from 'class-validator';

function normalizeText(value: unknown): unknown {
  return typeof value === 'string' ? value.normalize('NFC').trim() : value;
}

export class CloneCurriculumVersionDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 200)
  @Matches(/^[^\p{Cc}]+$/u)
  title?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 5000)
  @Matches(/^[^\p{Cc}]+$/u)
  changeSummary?: string;
}
