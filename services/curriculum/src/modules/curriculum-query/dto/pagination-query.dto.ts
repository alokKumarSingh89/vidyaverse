import { Transform } from 'class-transformer';

import { IsInt, Max, Min } from 'class-validator';

function parseInteger(value: unknown): unknown {
  if (typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value)) {
    return Number(value);
  }

  return value;
}

export class PaginationQueryDto {
  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(1000)
  page = 1;

  @Transform(({ value }) => parseInteger(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
