import { Transform } from 'class-transformer';

import { IsInt, Max, Min } from 'class-validator';

function parseInteger(value: unknown): unknown {
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    return Number(value);
  }

  return value;
}

export class CurriculumPaginationDto {
  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
