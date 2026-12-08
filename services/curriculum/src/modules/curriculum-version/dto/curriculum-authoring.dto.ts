import { Transform } from 'class-transformer';

import {
  IsEnum,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

import {
  CurriculumUnitType,
  LearningConceptType,
  LearningDifficulty,
  LearningObjectiveType,
} from '../../../generated/prisma/enums.js';

function normalizeText(value: unknown): unknown {
  return typeof value === 'string' ? value.normalize('NFC').trim() : value;
}

export class CreateCurriculumDto {
  @IsUUID()
  programCourseId!: string;

  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 80)
  @Matches(/^[A-Z0-9][A-Z0-9_-]*$/)
  code!: string;

  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 200)
  @Matches(/^[^\p{Cc}]+$/u)
  name!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 5000)
  description?: string;
}

export class CreateCurriculumVersionDto {
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 200)
  @Matches(/^[^\p{Cc}]+$/u)
  title!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 5000)
  description?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Length(2, 35)
  @Matches(/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/)
  defaultLocale?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 5000)
  changeSummary?: string;
}

export class AuthoringContentDto {
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 80)
  @Matches(/^[A-Z0-9][A-Z0-9_-]*$/)
  code!: string;

  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 200)
  @Matches(/^[^\p{Cc}]+$/u)
  title!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => normalizeText(value))
  @IsString()
  @Length(1, 5000)
  description?: string;

  @IsInt()
  @Min(0)
  @Max(100000)
  sortOrder!: number;
}

export class CreateCurriculumUnitDto extends AuthoringContentDto {
  @IsEnum(CurriculumUnitType)
  type!: CurriculumUnitType;

  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  parentUnitId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(10000)
  estimatedMinutes?: number;
}

export class CreateLearningConceptDto extends AuthoringContentDto {
  @IsUUID()
  curriculumUnitId!: string;

  @IsEnum(LearningConceptType)
  type!: LearningConceptType;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(LearningDifficulty)
  difficulty?: LearningDifficulty;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(10000)
  estimatedMinutes?: number;
}

export class CreateLearningObjectiveDto extends AuthoringContentDto {
  @IsEnum(LearningObjectiveType)
  type!: LearningObjectiveType;
}

export class CurriculumAuthoringParamDto {
  @IsUUID()
  curriculumId!: string;
}

export class ConceptAuthoringParamDto {
  @IsUUID()
  versionId!: string;

  @IsUUID()
  conceptId!: string;
}
