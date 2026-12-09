import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

import { AcademicTermType } from '../../../generated/prisma/enums.js';

import { SaveNamedCatalogRecordDto } from './academic-record.dto.js';
import { EducationSystemQueryDto } from './education-system.dto.js';

export class AcademicTermQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  academicLevelId?: string;

  @IsOptional()
  @IsUUID()
  academicProgramId?: string;

  @IsOptional()
  @IsEnum(AcademicTermType)
  type?: AcademicTermType;
}

export class SaveAcademicTermDto extends SaveNamedCatalogRecordDto {
  @IsUUID()
  academicLevelId!: string;

  @IsEnum(AcademicTermType)
  type!: AcademicTermType;

  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder!: number;
}
