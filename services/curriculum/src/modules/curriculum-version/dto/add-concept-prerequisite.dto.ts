import { Transform } from 'class-transformer';

import { IsUUID } from 'class-validator';

export class AddConceptPrerequisiteDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID()
  prerequisiteConceptId!: string;
}
