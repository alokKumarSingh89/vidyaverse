import { Transform } from 'class-transformer';

import { IsUUID } from 'class-validator';

import { CurriculumVersionParamDto } from './curriculum-version-param.dto.js';

export class CurriculumUnitParamDto extends CurriculumVersionParamDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID()
  unitId!: string;
}
