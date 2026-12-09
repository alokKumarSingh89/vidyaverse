import { IsOptional, IsUUID } from 'class-validator';

import { SaveAcademicRecordDto } from './academic-record.dto.js';
import { EducationSystemQueryDto } from './education-system.dto.js';

export class SubjectQueryDto extends EducationSystemQueryDto {
  @IsOptional()
  @IsUUID()
  academicAuthorityId?: string;
}

export class SaveSubjectDto extends SaveAcademicRecordDto {
  @IsUUID()
  academicAuthorityId!: string;
}
