import { Transform } from 'class-transformer';

import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { CatalogStatus } from '../../../generated/prisma/enums.js';

export function normalizeText(value: unknown): unknown {
  return typeof value === 'string' ? value.normalize('NFC').trim() : value;
}

export function normalizeOptionalText(value: unknown): unknown {
  const normalized = normalizeText(value);

  return normalized === '' ? null : normalized;
}

export class SaveAcademicRecordDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{0,49}$/)
  code!: string;

  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @Transform(({ value }) => normalizeOptionalText(value))
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsEnum(CatalogStatus)
  status!: CatalogStatus;
}

export class SaveNamedCatalogRecordDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{0,49}$/)
  code!: string;

  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @IsEnum(CatalogStatus)
  status!: CatalogStatus;
}
