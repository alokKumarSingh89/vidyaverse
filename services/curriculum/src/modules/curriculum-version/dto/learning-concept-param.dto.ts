import { Transform } from 'class-transformer';

import { IsUUID } from 'class-validator';

import { CurriculumVersionParamDto } from './curriculum-version-param.dto.js';

export class LearningConceptParamDto extends CurriculumVersionParamDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID()
  conceptId!: string;
}
