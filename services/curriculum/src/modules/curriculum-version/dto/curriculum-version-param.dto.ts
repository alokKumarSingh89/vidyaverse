import { Transform } from 'class-transformer';

import { IsUUID } from 'class-validator';

export class CurriculumVersionParamDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID()
  versionId!: string;
}
