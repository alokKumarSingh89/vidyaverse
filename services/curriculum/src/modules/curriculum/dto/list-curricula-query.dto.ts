import { Transform } from 'class-transformer';

import { IsEnum, IsString, IsUUID, Length, Matches, ValidateIf } from 'class-validator';

import { CatalogStatus } from '../../../generated/prisma/enums.js';

import { CurriculumPaginationDto } from './curriculum-pagination.dto.js';

export class ListCurriculaQueryDto extends CurriculumPaginationDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  programCourseId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(CatalogStatus)
  status?: CatalogStatus;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.normalize('NFC').trim() : value))
  @IsString()
  @Length(1, 100)
  @Matches(/^[^\p{Cc}]+$/u)
  search?: string;
}
