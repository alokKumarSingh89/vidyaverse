import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

import { AcademicProgramType, AcademicDeliveryMode } from '../../../generated/prisma/enums.js';

import { SaveAcademicRecordDto } from './academic-record.dto.js';
import { EducationSystemQueryDto } from './education-system.dto.js';

export class AcademicProgramQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  academicAuthorityId?: string;

  @IsOptional()
  @IsUUID()
  educationStageId?: string;

  @IsOptional()
  @IsEnum(AcademicProgramType)
  type?: AcademicProgramType;
}

export class SaveAcademicProgramDto extends SaveAcademicRecordDto {
  @IsUUID()
  academicAuthorityId!: string;

  @IsUUID()
  educationStageId!: string;

  @IsEnum(AcademicProgramType)
  type!: AcademicProgramType;

  @IsEnum(AcademicDeliveryMode)
  deliveryMode!: AcademicDeliveryMode;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  durationMonths?: number | null;
}
