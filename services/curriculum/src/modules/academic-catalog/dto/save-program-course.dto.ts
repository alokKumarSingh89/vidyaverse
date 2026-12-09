import { Transform } from 'class-transformer';

import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

import { CatalogStatus, CourseRequirementType } from '../../../generated/prisma/enums.js';

import { EducationSystemQueryDto } from './education-system.dto.js';

export class ManageProgramCourseQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  academicProgramId?: string;

  @IsOptional()
  @IsUUID()
  academicTermId?: string;

  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @IsOptional()
  @IsEnum(CourseRequirementType)
  requirementType?: CourseRequirementType;
}

export class SaveProgramCourseDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^[A-Z0-9][A-Z0-9_-]{0,49}$/)
  code!: string;

  @IsUUID()
  academicTermId!: string;

  @IsUUID()
  subjectId!: string;

  @IsOptional()
  @IsUUID()
  academicSpecializationId?: string | null;

  @IsEnum(CourseRequirementType)
  requirementType!: CourseRequirementType;

  @IsOptional()
  @IsNumber({
    allowNaN: false,
    allowInfinity: false,
    maxDecimalPlaces: 2,
  })
  @Min(0)
  @Max(9999.99)
  credits?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  theoryHours?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  practicalHours?: number | null;

  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder!: number;

  @IsEnum(CatalogStatus)
  status!: CatalogStatus;
}
