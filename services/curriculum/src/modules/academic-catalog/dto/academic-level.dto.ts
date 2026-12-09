import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

import { AcademicLevelType } from '../../../generated/prisma/enums.js';

import { SaveNamedCatalogRecordDto } from './academic-record.dto.js';
import { EducationSystemQueryDto } from './education-system.dto.js';

export class AcademicLevelQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  academicProgramId?: string;

  @IsOptional()
  @IsEnum(AcademicLevelType)
  type?: AcademicLevelType;
}

export class SaveAcademicLevelDto extends SaveNamedCatalogRecordDto {
  @IsUUID()
  academicProgramId!: string;

  @IsEnum(AcademicLevelType)
  type!: AcademicLevelType;

  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder!: number;
}
