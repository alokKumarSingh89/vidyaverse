import { Transform } from 'class-transformer';

import { IsEnum, IsOptional, IsString, IsUUID, IsUrl, MaxLength } from 'class-validator';

import { AcademicAuthorityType } from '../../../generated/prisma/enums.js';

import { normalizeOptionalText, SaveAcademicRecordDto } from './academic-record.dto.js';

import { EducationSystemQueryDto } from './education-system.dto.js';

export class AcademicAuthorityQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  educationSystemId?: string;

  @IsOptional()
  @IsEnum(AcademicAuthorityType)
  type?: AcademicAuthorityType;
}

export class SaveAcademicAuthorityDto extends SaveAcademicRecordDto {
  @IsUUID()
  educationSystemId!: string;

  @IsEnum(AcademicAuthorityType)
  type!: AcademicAuthorityType;

  @Transform(({ value }) => normalizeOptionalText(value))
  @IsOptional()
  @IsString()
  @MaxLength(50)
  shortName?: string | null;

  @Transform(({ value }) => normalizeOptionalText(value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
    require_valid_protocol: true,
    disallow_auth: true,
  })
  website?: string | null;
}
