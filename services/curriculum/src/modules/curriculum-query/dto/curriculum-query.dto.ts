import { Transform } from 'class-transformer';

import { IsEnum, IsString, IsUUID, Length, ValidateIf } from 'class-validator';

import { CatalogStatus, CurriculumStatus } from '../../../generated/prisma/enums.js';

import { PaginationQueryDto } from './pagination-query.dto.js';

export class CurriculumIdParamDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID()
  curriculumId!: string;
}

export class CurriculumListQueryDto extends PaginationQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().normalize('NFC') : value))
  @IsString()
  @Length(1, 100)
  search?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(CatalogStatus)
  status?: CatalogStatus;

  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  programCourseId?: string;
}

export class CurriculumVersionListQueryDto extends PaginationQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(CurriculumStatus)
  status?: CurriculumStatus;
}

export class ConceptListQueryDto extends PaginationQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  unitId?: string;
}
