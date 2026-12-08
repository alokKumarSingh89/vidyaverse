import { Transform } from 'class-transformer';

import { IsDefined, IsUUID, ValidateIf } from 'class-validator';

export class MoveCurriculumUnitDto {
  @ValidateIf((_object, value) => value !== null)
  @IsDefined()
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID()
  parentUnitId!: string | null;
}
