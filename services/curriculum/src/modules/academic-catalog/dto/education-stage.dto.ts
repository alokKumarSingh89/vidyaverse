import { IsInt, Max, Min } from 'class-validator';

import { SaveAcademicRecordDto } from './academic-record.dto.js';

export class SaveEducationStageDto extends SaveAcademicRecordDto {
  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder!: number;
}
