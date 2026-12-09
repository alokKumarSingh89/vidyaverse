import { IsOptional, IsUUID } from 'class-validator';

import { SaveAcademicRecordDto } from './academic-record.dto.js';
import { EducationSystemQueryDto } from './education-system.dto.js';

export class AcademicSpecializationQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  academicProgramId?: string;
}

export class SaveAcademicSpecializationDto extends SaveAcademicRecordDto {
  @IsUUID()
  academicProgramId!: string;
}
